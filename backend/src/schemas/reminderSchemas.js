import { z } from 'zod';
import { DOSE_STATUSES } from '../models/MedicineReminder.js';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/; // "HH:MM", 24h

const reminderFields = {
  medicineName: z.string().trim().min(1).max(255),
  dosage: z.string().trim().max(255).optional(),
  times: z.array(z.string().regex(TIME_RE, 'Expected "HH:MM"')).min(1).max(12),
  recurrence: z.array(z.string().trim().max(32)).max(7).optional(),
  startDate: z.string().trim().min(1).max(40),
  endDate: z.string().trim().max(40).nullable().optional(),
  isActive: z.boolean().optional(),
};

export const createReminderSchema = z.object(reminderFields).strict();
export const updateReminderSchema = z.object(reminderFields).partial().strict();

export const markDoseSchema = z
  .object({
    status: z.enum(DOSE_STATUSES),
  })
  .strict();
