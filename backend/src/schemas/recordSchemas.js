import { z } from 'zod';
import { objectId } from './common.js';
import { RECORD_TYPES } from '../models/ClinicalRecord.js';

export const createRecordSchema = z
  .object({
    patientId: objectId('patientId'),
    facilityId: objectId('facilityId').optional(),
    recordType: z.enum(RECORD_TYPES),
    title: z.string().trim().min(1).max(255),
    summary: z.string().trim().max(5000).optional(),
    // Structured clinical payload (vitals readings, triage summary
    // fields, etc.) — shape varies by recordType, bounded by overall
    // size rather than a fixed per-type schema.
    structuredData: z.record(z.string(), z.unknown()).optional(),
    isAiGenerated: z.boolean().optional(),
    occurredAt: z.string().trim().max(40).optional(),
  })
  .strict()
  .refine((val) => !val.structuredData || JSON.stringify(val.structuredData).length <= 50_000, {
    message: 'structuredData is too large.',
  });
