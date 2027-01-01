import { z } from 'zod';
import { objectId } from './common.js';
import { DOCUMENT_TYPES } from '../models/MedicalDocument.js';

// Multipart form fields always arrive as strings (multer), so this
// validates the text fields only — the file itself is validated
// separately in documentService.upload (magic-byte check against the
// declared Content-Type, size limit, extension).
export const uploadDocumentSchema = z
  .object({
    patientId: objectId('patientId'),
    facilityId: objectId('facilityId').optional(),
    documentType: z.enum(DOCUMENT_TYPES),
  })
  .strict();

// correctedData is a free-form structured object (whatever shape the
// extraction's structuredData takes — medicine names/dosages/etc, edited
// by the reviewing clinician) — bounded by an overall size cap rather
// than a fixed shape, since the extraction schema itself can evolve.
export const verifyExtractionSchema = z
  .object({
    correctedData: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  .refine((val) => JSON.stringify(val).length <= 50_000, {
    message: 'correctedData is too large.',
  });
