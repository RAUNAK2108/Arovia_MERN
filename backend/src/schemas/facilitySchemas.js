import { z } from 'zod';
import { FACILITY_TYPES } from '../models/Facility.js';

export const createFacilitySchema = z
  .object({
    name: z.string().trim().min(1).max(255),
    facilityType: z.enum(FACILITY_TYPES),
    code: z.string().trim().min(1).max(64),
    address: z.string().trim().max(500).optional(),
    district: z.string().trim().max(255).optional(),
    state: z.string().trim().max(255).optional(),
    phone: z.string().trim().max(32).optional(),
    website: z.string().trim().max(500).optional(),
  })
  .strict();
