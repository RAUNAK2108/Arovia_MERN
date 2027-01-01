import { z } from 'zod';

// MongoDB ObjectId — 24 hex chars. Every id that travels through a
// request body (as opposed to a route param, which services validate via
// mongoose.isValidObjectId before querying) is validated with this, so a
// malformed id is rejected by Zod with a 422 before it ever reaches a
// Mongoose query.
export const objectId = (label = 'id') =>
  z.string().regex(/^[0-9a-fA-F]{24}$/, `Invalid ${label}`);

// A short, bounded free-text field — used for names/titles/reasons/etc.
// where we want *some* length cap (defense against oversized-payload
// abuse) without being overly prescriptive about content.
export const shortText = (max = 500) => z.string().trim().min(1).max(max);
export const optionalShortText = (max = 500) => z.string().trim().max(max).optional();
