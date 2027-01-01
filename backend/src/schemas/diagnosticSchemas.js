import { z } from 'zod';
import { objectId } from './common.js';

export const createDiagnosticSchema = z
  .object({
    patientId: objectId('patientId'),
    facilityId: objectId('facilityId').optional(), // ADMIN-only override; service ignores it for non-admins
    consultationId: objectId('consultationId').optional(),
    testName: z.string().trim().min(1).max(255),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict();

export const submitDiagnosticResultSchema = z
  .object({
    resultData: z.record(z.string(), z.unknown()).optional(),
    resultSummary: z.string().trim().max(5000).optional(),
  })
  .strict()
  .refine((val) => !val.resultData || JSON.stringify(val.resultData).length <= 50_000, {
    message: 'resultData is too large.',
  });
