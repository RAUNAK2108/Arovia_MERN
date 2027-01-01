import { z } from 'zod';
import { objectId } from './common.js';
import { REFERRAL_STATUSES, REFERRAL_URGENCIES } from '../models/Referral.js';

export const createReferralSchema = z
  .object({
    patientId: objectId('patientId'),
    referredToFacilityId: objectId('referredToFacilityId'),
    referringFacilityId: objectId('referringFacilityId').optional(), // ADMIN-only override; service ignores it for non-admins
    consultationId: objectId('consultationId').optional(),
    reason: z.string().trim().min(1).max(2000),
    urgency: z.enum(REFERRAL_URGENCIES).optional(),
  })
  .strict();

// Only ACCEPTED/REJECTED/COMPLETED/CANCELLED are ever valid *targets* of
// a transition (PENDING is only ever a starting state) — the specific
// from->to legality is still enforced by referralService's own
// ALLOWED_TRANSITIONS table; this just bounds the shape.
export const respondReferralSchema = z
  .object({
    status: z.enum(REFERRAL_STATUSES),
    responseNotes: z.string().trim().max(2000).optional(),
  })
  .strict();
