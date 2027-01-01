import { z } from 'zod';
import { objectId } from './common.js';
import { TRIAGE_PRIORITIES } from '../models/TriageAssessment.js';

export const createTriageSchema = z
  .object({
    patientId: objectId('patientId'),
    symptoms: z.array(z.string().trim().min(1).max(255)).min(1).max(30),
    // Structured clinical input (per Document 2's requirement that triage
    // take structured vitals/history, not free text alone) — bounded by
    // overall size rather than a fixed shape, since the exact vitals
    // fields collected can vary.
    vitals: z.record(z.string(), z.unknown()).optional(),
    history: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  .refine(
    (val) =>
      (!val.vitals || JSON.stringify(val.vitals).length <= 20_000) &&
      (!val.history || JSON.stringify(val.history).length <= 20_000),
    { message: 'vitals/history payload is too large.' }
  );

export const reviewTriageSchema = z
  .object({
    finalPriority: z.enum(TRIAGE_PRIORITIES),
    reviewNotes: z.string().trim().max(2000).optional(),
  })
  .strict();
