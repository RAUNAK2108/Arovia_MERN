import { z } from 'zod';
import { objectId } from './common.js';
import { APPOINTMENT_STATUSES, APPOINTMENT_TYPES } from '../models/Appointment.js';

export const createAppointmentSchema = z
  .object({
    patientId: objectId('patientId'),
    facilityId: objectId('facilityId'),
    doctorUserId: objectId('doctorUserId').optional(),
    scheduledAt: z.string().trim().min(1).max(40),
    appointmentType: z.enum(APPOINTMENT_TYPES).optional(),
    reason: z.string().trim().max(1000).optional(),
  })
  .strict();

// patientId/facilityId are deliberately NOT updatable — rebinding an
// appointment to a different patient or facility is not a supported edit
// and would bypass the facility-scoping checks the update() service
// performs only against the appointment as it already exists.
export const updateAppointmentSchema = z
  .object({
    doctorUserId: objectId('doctorUserId').nullable().optional(),
    scheduledAt: z.string().trim().min(1).max(40).optional(),
    reason: z.string().trim().max(1000).optional(),
    status: z.enum(APPOINTMENT_STATUSES).optional(),
  })
  .strict();
