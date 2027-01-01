import { z } from 'zod';

// These two endpoints are the most attacker-exposed in the whole app —
// unauthenticated, unrate-limited-by-identity (only by IP), and the
// first thing anyone scanning the API will hit. Strict, explicit
// schemas here reject malformed/oversized/unexpected-shape input before
// it reaches any service or database code.
export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  phone: z.string().trim().min(10).max(32),
  fullName: z.string().trim().min(1).max(255),
  password: z.string().min(8).max(128),
  facilityId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid facilityId').optional(),
}).strict(); // .strict() rejects unexpected extra fields (e.g. a smuggled "role")

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(1).max(128),
}).strict();

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).max(2000),
}).strict();
