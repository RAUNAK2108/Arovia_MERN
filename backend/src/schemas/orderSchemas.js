import { z } from 'zod';
import { objectId } from './common.js';
import { FULFILLMENT_MODES } from '../models/Order.js';

export const checkoutSchema = z
  .object({
    mode: z.enum(FULFILLMENT_MODES),
    deliveryAddress: z.string().trim().min(1).max(500).optional(),
    pharmacyId: objectId('pharmacyId').optional(),
  })
  .strict();

// `method` isn't constrained to a fixed enum by paymentService/the
// payment provider abstraction itself (it's passed through as-is to
// whichever gateway provider is configured), so this only bounds it as a
// short string rather than guessing at gateway-specific values.
export const initiatePaymentSchema = z
  .object({
    orderId: objectId('orderId'),
    method: z.string().trim().min(1).max(32).optional(),
  })
  .strict();
