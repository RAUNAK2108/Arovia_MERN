import { MedicalDocument, DocumentExtraction, DOCUMENT_TYPES } from '../models/MedicalDocument.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import * as patientService from './patientService.js';
import { recordAudit } from './auditService.js';
import { saveFile } from '../storage/local.js';
import { enqueueDocumentProcessing } from '../queues/documentQueue.js';

const ALLOWED_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10MB, matches the upload UI's stated limit

// Multer's file.mimetype is just the Content-Type the client put on the
// multipart part — fully attacker-controlled, not verified against the
// actual bytes. Checking the allow-list against that header alone means a
// renamed/relabeled file of any type would pass as long as the attacker
// also lies about the Content-Type. This checks each allowed type's real
// magic-byte signature so the declared type must match the file content,
// before it's ever written to disk or handed to the OCR pipeline.
function matchesMagicBytes(buffer, mimetype) {
  if (buffer.length < 4) return false;
  switch (mimetype) {
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
        buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
      );
    case 'image/webp':
      return (
        buffer.length >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
      );
    case 'application/pdf':
      return buffer.toString('ascii', 0, 4) === '%PDF';
    default:
      return false;
  }
}

export async function upload({ patientId, facilityId, documentType, file }, currentUser) {
  if (!DOCUMENT_TYPES.includes(documentType)) {
    throw new ValidationAppError(`Invalid document_type. Allowed: ${DOCUMENT_TYPES.join(', ')}.`);
  }
  // getForAccess already blocks a PATIENT from passing anyone else's
  // patientId (self-only enforcement lives there) — so a patient
  // uploading their own prescription for OCR is safe as-is.
  const patient = await patientService.getForAccess(patientId, currentUser);

  let resolvedFacilityId;
  if (currentUser.role === ROLES.PATIENT) {
    // Never trust a client-supplied facility_id for a patient upload —
    // always attribute it to their own home facility.
    resolvedFacilityId = patient.homeFacilityId;
    if (!resolvedFacilityId) {
      throw new ValidationAppError(
        "Your account isn't linked to a facility yet. Visit your nearest facility to complete registration before uploading documents."
      );
    }
  } else {
    if (currentUser.role !== ROLES.ADMIN && String(currentUser.facilityId) !== String(facilityId)) {
      throw new ForbiddenError('You may only upload documents for your own facility.');
    }
    resolvedFacilityId = facilityId;
  }

  if (!ALLOWED_CONTENT_TYPES.has(file.mimetype)) {
    throw new ValidationAppError(`Unsupported file type '${file.mimetype}'. Allowed: ${[...ALLOWED_CONTENT_TYPES].join(', ')}.`);
  }
  if (!file.buffer || file.buffer.length === 0) throw new ValidationAppError('Uploaded file is empty.');
  if (file.buffer.length > MAX_DOCUMENT_SIZE_BYTES) {
    throw new ValidationAppError(`File exceeds maximum size of ${MAX_DOCUMENT_SIZE_BYTES / (1024 * 1024)}MB.`);
  }
  // The declared Content-Type must be backed by the file's actual bytes —
  // closes the spoofed-upload gap described above.
  if (!matchesMagicBytes(file.buffer, file.mimetype)) {
    throw new ValidationAppError('The uploaded file does not match its declared file type.');
  }

  const storageKey = await saveFile(file.buffer, { filenameHint: file.originalname, contentType: file.mimetype });

  const document = await MedicalDocument.create({
    patientId: patient._id,
    facilityId: resolvedFacilityId,
    uploadedByUserId: currentUser._id,
    documentType,
    originalFilename: file.originalname,
    contentType: file.mimetype,
    sizeBytes: file.buffer.length,
    storageKey,
  });

  await recordAudit({
    actorUserId: currentUser._id,
    action: 'DOCUMENT_UPLOADED',
    resourceType: 'medical_document',
    resourceId: document._id.toString(),
    facilityId: document.facilityId,
    metadata: { patientId: patient._id.toString(), documentType },
  });

  await enqueueDocumentProcessing(document._id.toString());
  return document;
}

async function getForAccess(documentId, currentUser) {
  const document = await MedicalDocument.findById(documentId);
  if (!document) throw new NotFoundError('Document not found.');
  // Reuses patient-level authorization — a patient can only see their own
  // documents, staff are scoped by facility (handled inside getForAccess).
  await patientService.getForAccess(document.patientId, currentUser);
  return document;
}

export async function listForPatient(patientId, { page = 1, pageSize = 20 }, currentUser) {
  await patientService.getForAccess(patientId, currentUser);
  const query = { patientId };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    MedicalDocument.find(query).skip(skip).limit(pageSize).sort({ createdAt: -1 }),
    MedicalDocument.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function getExtraction(documentId, currentUser) {
  const document = await getForAccess(documentId, currentUser);
  const extraction = await DocumentExtraction.findOne({ documentId: document._id });
  if (!extraction) throw new NotFoundError('This document has not finished processing yet.');
  return extraction;
}

export async function verifyExtraction(documentId, correctedData, currentUser) {
  if (currentUser.role === ROLES.PATIENT) {
    throw new ForbiddenError('Only care team members can confirm an extracted prescription.');
  }
  const document = await getForAccess(documentId, currentUser);
  const extraction = await DocumentExtraction.findOne({ documentId: document._id });
  if (!extraction) throw new NotFoundError('This document has not finished processing yet.');

  extraction.correctedData = correctedData ?? extraction.extractedData;
  extraction.isHumanVerified = true;
  extraction.verifiedByUserId = currentUser._id;
  extraction.verifiedAt = new Date();
  await extraction.save();

  document.status = 'REVIEWED';
  await document.save();

  await recordAudit({
    actorUserId: currentUser._id,
    action: 'DOCUMENT_EXTRACTION_VERIFIED',
    resourceType: 'medical_document',
    resourceId: document._id.toString(),
    facilityId: document.facilityId,
  });

  return extraction;
}
