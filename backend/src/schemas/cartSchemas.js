import { z } from 'zod';
import { objectId } from './common.js';

export const addCartItemSchema = z
  .object({
    medicineId: objectId('medicineId'),
    quantity: z.coerce.number().int().min(1).max(100),
  })
  .strict();
