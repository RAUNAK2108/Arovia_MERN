import { TriageAssessment } from '../models/TriageAssessment.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import * as patientService from './patientService.js';
import { triageAssess } from './aiServiceClient.js';
import { recordAudit } from './auditService.js';

/**
 * Node retrieves the patient context it needs from MongoDB, sends only
 * that (symptoms/vitals/history — no PII beyond what's needed) to the
 * Python AI service, and persists the result. The AI's output is
 * decision SUPPORT ONLY: status starts PENDING_REVIEW and nothing reads
 * aiPriority as authoritative anywhere else in the app until a human
 * sets finalPriority via review() below — same pattern as document
 * extraction and prescription OCR.
 */
export async function create({ patientId, symptoms, vitals, history }, currentUser) {
  if (currentUser.role === ROLES.PATIENT) throw new ForbiddenError('Triage must be performed by a health worker or doctor.');
  const patient = await patientService.getForAccess(patientId, currentUser);
  if (!Array.isArray(symptoms) || symptoms.length === 0) throw new ValidationAppError('At least one symptom is required.');

  const aiResult = await triageAssess(symptoms, vitals || {}, history || {});

  const assessment = await TriageAssessment.create({
    patientId: patient._id,
    facilityId: currentUser.facilityId,
    performedByUserId: currentUser._id,
    symptoms, vitals: vitals || null, historySnapshot: history || null,
    aiPriority: aiResult.priority || null,
    aiRecommendedPathway: aiResult.recommended_pathway || aiResult.recommendedPathway || null,
    aiRationale: aiResult.rationale || null,
    aiProvider: aiResult.provider || null,
    aiConfidence: aiResult.confidence ?? null,
  });

  await recordAudit({
    actorUserId: currentUser._id, action: 'TRIAGE_ASSESSED', resourceType: 'triage_assessment',
    resourceId: assessment._id.toString(), facilityId: currentUser.facilityId,
    metadata: { patientId: patient._id.toString(), aiPriority: assessment.aiPriority },
  });
  return assessment;
}

async function getForAccess(triageId, currentUser) {
  const assessment = await TriageAssessment.findById(triageId);
  if (!assessment) throw new NotFoundError('Triage assessment not found.');
  await patientService.getForAccess(assessment.patientId, currentUser);
  return assessment;
}

export async function listPendingReview(currentUser, { page = 1, pageSize = 20 }) {
  if (currentUser.role === ROLES.PATIENT) throw new ForbiddenError('Not permitted.');
  const query = { status: 'PENDING_REVIEW' };
  if (currentUser.role !== ROLES.ADMIN) query.facilityId = currentUser.facilityId;

  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    TriageAssessment.find(query).sort({ createdAt: 1 }).skip(skip).limit(pageSize), // oldest first — these are waiting for review
    TriageAssessment.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function listForPatient(patientId, { page = 1, pageSize = 20 }, currentUser) {
  await patientService.getForAccess(patientId, currentUser);
  const query = { patientId };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    TriageAssessment.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    TriageAssessment.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

// The human review step — this is what actually makes a priority
// "trusted". finalPriority is independent of aiPriority; a
// clinician can (and should be free to) override the AI's suggestion.
export async function review(triageId, { finalPriority, reviewNotes }, currentUser) {
  if (currentUser.role === ROLES.PATIENT) throw new ForbiddenError('Not permitted.');
  const assessment = await getForAccess(triageId, currentUser);
  if (!finalPriority) throw new ValidationAppError('finalPriority is required.');

  assessment.finalPriority = finalPriority;
  assessment.reviewNotes = reviewNotes || null;
  assessment.reviewedByUserId = currentUser._id;
  assessment.reviewedAt = new Date();
  assessment.status = finalPriority === assessment.aiPriority ? 'REVIEWED' : 'OVERRIDDEN';
  await assessment.save();
  return assessment;
}
