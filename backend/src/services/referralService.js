import { Referral } from '../models/Referral.js';
import { ROLES } from '../models/roles.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import * as patientService from './patientService.js';
import { recordAudit } from './auditService.js';

// Valid transitions only — prevents e.g. jumping straight from PENDING to
// COMPLETED, or "reopening" a CANCELLED referral.
const ALLOWED_TRANSITIONS = {
  PENDING: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['COMPLETED', 'CANCELLED'],
  REJECTED: [],
  COMPLETED: [],
  CANCELLED: [],
};

export async function create(data, currentUser) {
  if (![ROLES.DOCTOR, ROLES.HEALTH_WORKER, ROLES.FACILITY_ADMIN, ROLES.ADMIN].includes(currentUser.role)) {
    throw new ForbiddenError('You are not permitted to create referrals.');
  }
  const patient = await patientService.getForAccess(data.patientId, currentUser);
  if (!data.referredToFacilityId || !data.reason) {
    throw new ValidationAppError('referredToFacilityId and reason are required.');
  }
  const referringFacilityId = currentUser.role === ROLES.ADMIN ? (data.referringFacilityId || currentUser.facilityId) : currentUser.facilityId;

  const referral = await Referral.create({
    patientId: patient._id,
    referringFacilityId,
    referredToFacilityId: data.referredToFacilityId,
    referredByUserId: currentUser._id,
    consultationId: data.consultationId || null,
    reason: data.reason,
    urgency: data.urgency || 'ROUTINE',
  });

  await recordAudit({
    actorUserId: currentUser._id, action: 'REFERRAL_CREATED', resourceType: 'referral',
    resourceId: referral._id.toString(), facilityId: referringFacilityId,
    metadata: { patientId: patient._id.toString(), referredToFacilityId: String(data.referredToFacilityId) },
  });
  return referral;
}

async function getForAccess(referralId, currentUser) {
  const referral = await Referral.findById(referralId);
  if (!referral) throw new NotFoundError('Referral not found.');
  if (currentUser.role !== ROLES.ADMIN) {
    const facilityId = String(currentUser.facilityId);
    const isParty = facilityId === String(referral.referringFacilityId) || facilityId === String(referral.referredToFacilityId);
    if (currentUser.role === ROLES.PATIENT) {
      await patientService.getForAccess(referral.patientId, currentUser);
    } else if (!isParty) {
      throw new ForbiddenError('You do not have access to this referral.');
    }
  }
  return referral;
}

// Lists referrals where the caller's facility is either party — a
// receiving facility needs to see incoming referrals just as much as a
// referring facility needs to track ones it sent out.
export async function list(currentUser, { page = 1, pageSize = 20, status, direction }) {
  const query = {};
  if (currentUser.role === ROLES.PATIENT) {
    const patient = await patientService.getMyRecord(currentUser);
    query.patientId = patient._id;
  } else if (currentUser.role !== ROLES.ADMIN) {
    if (direction === 'incoming') query.referredToFacilityId = currentUser.facilityId;
    else if (direction === 'outgoing') query.referringFacilityId = currentUser.facilityId;
    else query.$or = [{ referringFacilityId: currentUser.facilityId }, { referredToFacilityId: currentUser.facilityId }];
  }
  if (status) query.status = status;

  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Referral.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    Referral.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function respond(referralId, { status, responseNotes }, currentUser) {
  const referral = await getForAccess(referralId, currentUser);
  if (currentUser.role === ROLES.PATIENT) throw new ForbiddenError('Patients cannot respond to referrals.');
  // Only the RECEIVING facility can accept/reject — the referring side
  // doesn't get to decide the outcome of its own request.
  if (currentUser.role !== ROLES.ADMIN && String(currentUser.facilityId) !== String(referral.referredToFacilityId)) {
    throw new ForbiddenError('Only the receiving facility can respond to this referral.');
  }
  if (!ALLOWED_TRANSITIONS[referral.status]?.includes(status)) {
    throw new ConflictError(`Cannot move a referral from ${referral.status} to ${status}.`);
  }

  referral.status = status;
  referral.responseNotes = responseNotes || null;
  referral.acceptedByUserId = status === 'ACCEPTED' ? currentUser._id : referral.acceptedByUserId;
  referral.respondedAt = new Date();
  await referral.save();

  await recordAudit({
    actorUserId: currentUser._id, action: 'REFERRAL_STATUS_CHANGED', resourceType: 'referral',
    resourceId: referral._id.toString(), facilityId: referral.referredToFacilityId, metadata: { status },
  });
  return referral;
}

export { getForAccess };
