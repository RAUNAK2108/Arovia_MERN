import { z } from 'zod';
import { objectId } from './common.js';

const prescriptionItemSchema = z
  .object({
    medicineName: z.string().trim().min(1).max(255),
    dosage: z.string().trim().max(255).optional(),
    frequency: z.string().trim().max(255).optional(),
    durationDays: z.coerce.number().int().min(1).max(3650).optional(),
    instructions: z.string().trim().max(1000).optional(),
  })
  .strict();

export const createPrescriptionSchema = z
  .object({
    patientId: objectId('patientId'),
    facilityId: objectId('facilityId'),
    consultationId: objectId('consultationId').optional(),
    items: z.array(prescriptionItemSchema).min(1).max(50),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict();
