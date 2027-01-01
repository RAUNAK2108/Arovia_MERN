import { z } from 'zod';
import { ROLE_VALUES } from '../models/roles.js';
import { objectId } from './common.js';

// Admin/facility-admin staff provisioning — the role-grant restriction
// itself (a FACILITY_ADMIN may only grant DOCTOR/HEALTH_WORKER at their
// own facility) is enforced in userService.createByAdmin; this schema
// only bounds the shape, so an invalid role string is rejected before it
// even reaches that check.
export const createUserSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(255),
    phone: z.string().trim().min(10).max(32),
    fullName: z.string().trim().min(1).max(255),
    password: z.string().min(8).max(128),
    role: z.enum(ROLE_VALUES),
    facilityId: objectId('facilityId').optional(),
  })
  .strict();
