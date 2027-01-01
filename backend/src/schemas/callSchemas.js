import { z } from 'zod';
import { objectId } from './common.js';
import { CALL_STATUSES } from '../models/Call.js';

export const initiateCallSchema = z
  .object({
    patientId: objectId('patientId').optional(),
    calleeUserId: objectId('calleeUserId'),
  })
  .strict();

// The route accepts `status` via either the query string or the body
// (`req.query.status || req.body.status`) — so status is optional here
// rather than required, but must still be a valid status if present in
// the body.
export const updateCallStatusSchema = z
  .object({
    status: z.enum(CALL_STATUSES).optional(),
  })
  .strict();
