import { z } from 'zod';
import { objectId } from './common.js';

// Ordinary profile fields only — deliberately does NOT include
// homeFacilityId. That field used to live here (shared with
// createPatientSchema below), which meant any staff member who could
// PATCH a routine field on a patient (phone, address, allergies...)
// could smuggle a `homeFacilityId` change into the very same request —
// reassigning a patient to a facility they have no relationship to at
// all, with no destination-facility validation and no distinguishable
// audit trail from an ordinary edit. See patientService.transfer() for
// the dedicated, authorized workflow that replaces this.
const patientProfileFields = {
  fullName: z.string().trim().min(1).max(255),
  dateOfBirth: z.string().trim().max(40).optional(),
  phone: z.string().trim().max(32).optional(),
  address: z.string().trim().max(500).optional(),
  villageOrWard: z.string().trim().max(255).optional(),
  gender: z.string().trim().max(32).optional(),
  bloodGroup: z.string().trim().max(16).optional(),
  knownAllergies: z.string().trim().max(2000).optional(),
  knownConditions: z.string().trim().max(2000).optional(),
};

export const createPatientSchema = z.object({
  ...patientProfileFields,
  homeFacilityId: objectId('homeFacilityId'),
}).strict();

// PATCH — every profile field optional. homeFacilityId is intentionally
// absent: `.strict()` rejects it outright rather than silently dropping
// it, so a client that tries to include it gets a clear 422 instead of
// the field being quietly ignored (which could look like it "worked").
export const updatePatientSchema = z.object(patientProfileFields).partial().strict();

export const transferPatientSchema = z.object({
  newFacilityId: objectId('newFacilityId'),
  reason: z.string().trim().min(1).max(500),
}).strict();
