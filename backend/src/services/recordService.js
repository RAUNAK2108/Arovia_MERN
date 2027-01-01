import { ClinicalRecord } from '../models/ClinicalRecord.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import * as patientService from './patientService.js';
import { recordAudit } from './auditService.js';

export async function getTimeline(patientId, { page = 1, pageSize = 20, recordType }, currentUser) {
  await patientService.getForAccess(patientId, currentUser);
  const query = { patientId };
  if (recordType) query.recordType = recordType;

  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    ClinicalRecord.find(query).sort({ occurredAt: -1 }).skip(skip).limit(pageSize),
    ClinicalRecord.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function create(data, currentUser) {
  if (currentUser.role === ROLES.PATIENT) {
    throw new ForbiddenError('Patients cannot add entries to their own clinical timeline.');
  }
  const patient = await patientService.getForAccess(data.patientId, currentUser);
  if (!data.title || !data.recordType) throw new ValidationAppError('title and recordType are required.');

  const record = await ClinicalRecord.create({
    patientId: patient._id,
    facilityId: data.facilityId || currentUser.facilityId,
    recordedByUserId: currentUser._id,
    recordType: data.recordType,
    title: data.title,
    summary: data.summary || null,
    structuredData: data.structuredData || null,
    isAiGenerated: Boolean(data.isAiGenerated),
    occurredAt: data.occurredAt || new Date(),
  });

  await recordAudit({
    actorUserId: currentUser._id, action: 'CLINICAL_RECORD_CREATED', resourceType: 'clinical_record',
    resourceId: record._id.toString(), facilityId: record.facilityId, metadata: { patientId: patient._id.toString() },
  });
  return record;
}

// AI-generated timeline entries (e.g. a triage summary auto-appended)
// must be reviewable, not treated as final — this is the human-review
// gate for that, same pattern as document extraction verification.
export async function markReviewed(recordId, currentUser) {
  if (currentUser.role === ROLES.PATIENT) throw new ForbiddenError('Only care team members can review timeline entries.');
  const record = await ClinicalRecord.findById(recordId);
  if (!record) throw new NotFoundError('Record not found.');
  await patientService.getForAccess(record.patientId, currentUser);

  record.aiReviewedByUserId = currentUser._id;
  record.aiReviewedAt = new Date();
  await record.save();
  return record;
}
