import { z } from 'zod';
import { objectId } from './common.js';
import { HOME_VISIT_STATUSES } from '../models/HomeVisit.js';

export const createHomeVisitSchema = z
  .object({
    patientId: objectId('patientId'),
    reason: z.string().trim().min(1).max(1000),
    scheduledFor: z.string().trim().min(1).max(40),
  })
  .strict();

export const updateHomeVisitSchema = z
  .object({
    status: z.enum(HOME_VISIT_STATUSES).optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .strict();
