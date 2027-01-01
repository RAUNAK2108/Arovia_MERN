import mongoose from 'mongoose';
import { Patient } from '../models/Patient.js';
import { Facility } from '../models/Facility.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';

/**
 * The single choke point for "can this user touch this patient record" —
 * every route/service that reads or writes a specific patient MUST go
 * through this rather than re-implementing the check, exactly like the
 * original PatientService.get_for_access(). This is the function most
 * responsible for preventing IDOR/BOLA in the whole app — get it wrong
 * here and every module built on top of it (documents, appointments,
 * records) inherits the hole.
 *
 * PATIENT: only their own linked record.
 * DOCTOR / HEALTH_WORKER / FACILITY_ADMIN: only patients whose home
 *     facility matches their own facility.
 * ADMIN: unrestricted.
 */
export async function getForAccess(patientId, currentUser) {
  if (!mongoose.isValidObjectId(patientId)) throw new NotFoundError('Patient not found.');
  const patient = await Patient.findById(patientId);
  if (!patient) throw new NotFoundError('Patient not found.');

  if (currentUser.role === ROLES.PATIENT) {
    if (!patient.userId || String(patient.userId) !== String(currentUser._id)) {
      throw new ForbiddenError('You may only access your own patient record.');
    }
  } else if (currentUser.role !== ROLES.ADMIN) {
    if (String(currentUser.facilityId) !== String(patient.homeFacilityId)) {
      throw new ForbiddenError("You do not have access to this patient's facility.");
    }
  }

  await recordAudit({
    actorUserId: currentUser._id,
    action: 'PATIENT_RECORD_ACCESSED',
    resourceType: 'patient',
    resourceId: patient._id.toString(),
    facilityId: patient.homeFacilityId,
  });
  return patient;
}

export async function getMyRecord(currentUser) {
  if (currentUser.role !== ROLES.PATIENT) {
    throw new ForbiddenError('Only patient accounts have a self-linked patient record.');
  }
  const patient = await Patient.findOne({ userId: currentUser._id });
  if (!patient) {
    throw new NotFoundError(
      'No patient record is linked to your account yet. Visit your nearest facility to complete registration, or contact support.'
    );
  }
  return patient;
}

export async function list({ page = 1, pageSize = 20, facilityId, status, search }, currentUser) {
  const query = {};
  // Non-admin staff are hard-scoped to their own facility regardless of
  // what facility_id was passed in — same rule as the original backend.
  if (currentUser.role !== ROLES.ADMIN) {
    query.homeFacilityId = currentUser.facilityId;
  } else if (facilityId) {
    query.homeFacilityId = facilityId;
  }
  if (status) query.status = status;
  if (search) query.$text = { $search: search };

  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Patient.find(query).skip(skip).limit(pageSize).sort({ createdAt: -1 }),
    Patient.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function create(data, currentUser) {
  if (![ROLES.ADMIN, ROLES.FACILITY_ADMIN, ROLES.HEALTH_WORKER, ROLES.DOCTOR].includes(currentUser.role)) {
    throw new ForbiddenError('You are not permitted to register patients.');
  }
  if (currentUser.role !== ROLES.ADMIN && String(currentUser.facilityId) !== String(data.homeFacilityId)) {
    throw new ForbiddenError('You may only register patients at your own facility.');
  }
  if (!data.fullName || !data.homeFacilityId) {
    throw new ValidationAppError('fullName and homeFacilityId are required.');
  }

  const patient = await Patient.create({ ...data, registeredByUserId: currentUser._id });

  await recordAudit({
    actorUserId: currentUser._id,
    action: 'PATIENT_REGISTERED',
    resourceType: 'patient',
    resourceId: patient._id.toString(),
    facilityId: patient.homeFacilityId,
  });
  return patient;
}

export async function update(patientId, data, currentUser) {
  const patient = await getForAccess(patientId, currentUser);
  if (currentUser.role === ROLES.PATIENT) {
    throw new ForbiddenError('Patients cannot edit their own clinical record.');
  }
  // Defense in depth: updatePatientSchema's .strict() already rejects a
  // homeFacilityId in the request body before this function ever runs,
  // but this function isn't only reachable from that one route — a
  // future caller that builds `data` itself (a script, another service)
  // must not be able to re-home a patient as a side effect of an
  // ordinary field edit either. Reassignment only ever happens through
  // transfer() below, which validates the destination and audits it
  // distinctly from a routine profile edit.
  if ('homeFacilityId' in data) {
    throw new ValidationAppError('Use the dedicated transfer endpoint to change a patient\'s home facility.');
  }
  Object.assign(patient, data);
  await patient.save();

  await recordAudit({
    actorUserId: currentUser._id,
    action: 'PATIENT_RECORD_MODIFIED',
    resourceType: 'patient',
    resourceId: patient._id.toString(),
    facilityId: patient.homeFacilityId,
  });
  return patient;
}

// Dedicated, authorized workflow for moving a patient's home facility —
// see the comment on updatePatientSchema for why this isn't just another
// field on the ordinary profile PATCH. Restricted to ADMIN (unrestricted)
// or a FACILITY_ADMIN of the patient's CURRENT (source) facility: a
// facility admin has real authority to let a patient under their care
// leave for another facility, but no legitimate reason to reassign a
// patient they have no relationship to, so this does not extend to
// FACILITY_ADMINs of the destination facility or to DOCTOR/HEALTH_WORKER.
export async function transfer(patientId, { newFacilityId, reason }, currentUser) {
  const patient = await getForAccess(patientId, currentUser);

  const isSourceFacilityAdmin = currentUser.role === ROLES.FACILITY_ADMIN && String(currentUser.facilityId) === String(patient.homeFacilityId);
  if (currentUser.role !== ROLES.ADMIN && !isSourceFacilityAdmin) {
    throw new ForbiddenError('Only an administrator, or a facility admin at the patient\'s current facility, may transfer a patient.');
  }

  if (String(newFacilityId) === String(patient.homeFacilityId)) {
    throw new ValidationAppError('newFacilityId is the same as the patient\'s current facility.');
  }
  const destination = await Facility.findById(newFacilityId);
  if (!destination || destination.isActive === false) {
    throw new ValidationAppError('The destination facility does not exist or is not active.');
  }

  const previousFacilityId = patient.homeFacilityId;
  patient.homeFacilityId = destination._id;
  await patient.save();

  await recordAudit({
    actorUserId: currentUser._id,
    action: 'PATIENT_TRANSFERRED',
    resourceType: 'patient',
    resourceId: patient._id.toString(),
    facilityId: destination._id,
    metadata: { previousFacilityId: previousFacilityId?.toString() || null, newFacilityId: destination._id.toString(), reason },
  });
  return patient;
}
