import { z } from 'zod';
import { objectId } from './common.js';
import { NOTIFICATION_CHANNELS } from '../models/Notification.js';

export const createNotificationSchema = z
  .object({
    recipientUserId: objectId('recipientUserId'),
    patientId: objectId('patientId').optional(),
    facilityId: objectId('facilityId').optional(),
    title: z.string().trim().min(1).max(255),
    body: z.string().trim().min(1).max(2000),
    channel: z.enum(NOTIFICATION_CHANNELS).optional(),
    notificationType: z.string().trim().max(64).optional(),
  })
  .strict();
