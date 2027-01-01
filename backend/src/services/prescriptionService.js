import { Prescription } from '../models/Prescription.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import * as patientService from './patientService.js';
import { recordAudit } from './auditService.js';

// TODO(clinical-records module): the original backend also wrote a
// ClinicalRecord timeline entry here ("Prescription issued"). Deferred
// until that module's schema is designed properly rather than bolting
// on a placeholder shape now — see the Clinical Records/Timeline module.

export async function create({ patientId, facilityId, consultationId, items, notes }, currentUser) {
  if (![ROLES.DOCTOR, ROLES.ADMIN].includes(currentUser.role)) {
    throw new ForbiddenError('Only a doctor can issue a prescription.');
  }
  const patient = await patientService.getForAccess(patientId, currentUser);
  if (currentUser.role !== ROLES.ADMIN && String(currentUser.facilityId) !== String(facilityId)) {
    throw new ForbiddenError('You may only issue prescriptions at your own facility.');
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new ValidationAppError('At least one medicine item is required.');
  }

  const prescription = await Prescription.create({
    patientId: patient._id, facilityId, consultationId: consultationId || null,
    items, notes: notes || null, prescribedByUserId: currentUser._id,
  });

  await recordAudit({
    actorUserId: currentUser._id, action: 'PRESCRIPTION_ISSUED', resourceType: 'prescription',
    resourceId: prescription._id.toString(), facilityId,
    metadata: { patientId: patient._id.toString(), itemCount: items.length },
  });

  return prescription;
}

export async function getForAccess(prescriptionId, currentUser) {
  const prescription = await Prescription.findById(prescriptionId);
  if (!prescription) throw new NotFoundError('Prescription not found.');
  await patientService.getForAccess(prescription.patientId, currentUser);
  return prescription;
}

export async function listForPatient(patientId, { page = 1, pageSize = 20 }, currentUser) {
  await patientService.getForAccess(patientId, currentUser);
  const query = { patientId };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Prescription.find(query).sort({ issuedAt: -1 }).skip(skip).limit(pageSize),
    Prescription.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}
