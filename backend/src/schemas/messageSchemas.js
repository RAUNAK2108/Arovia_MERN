import { z } from 'zod';
import { objectId } from './common.js';

export const sendMessageSchema = z
  .object({
    recipientUserId: objectId('recipientUserId'),
    patientId: objectId('patientId').optional(),
    body: z.string().trim().min(1).max(4000),
  })
  .strict();
