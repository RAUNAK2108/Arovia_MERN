import { z } from 'zod';

// .strict() rejects any unexpected field outright rather than silently
// dropping it — same reasoning as authSchemas.js. message is capped well
// below any reasonable chat turn to bound the cost of each LLM call.
export const chatbotMessageSchema = z
  .object({
    message: z.string().trim().min(1).max(2000),
    language: z.enum(['en', 'hi', 'mr']).optional(),
  })
  .strict();
