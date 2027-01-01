/**
 * Payment provider abstraction. Never hard-code a gateway's API/logic
 * directly into order/checkout code — everything gateway-specific lives
 * behind this interface, selected by PAYMENT_PROVIDER.
 *
 * The default ("unconfigured") provider does exactly what the original
 * backend did: creates a PENDING transaction record and is explicit that
 * nothing has been charged. This is intentional, not a placeholder bug —
 * wiring a real gateway (Razorpay, Stripe, etc.) means implementing this
 * same interface with real credentials, not changing any calling code.
 */

import { env } from '../config/env.js';

class UnconfiguredPaymentProvider {
  async initiate({ amount, method }) {
    return {
      gateway: 'unconfigured',
      gatewayReference: null,
      status: 'PENDING',
      checkoutUrl: null,
      message: 'Payment gateway is not configured. No payment has been charged and the order remains pending.',
    };
  }

  // Webhooks need per-provider signature verification before any
  // transaction state can be trusted — deliberately unimplemented here,
  // same as the original backend's explicit 501.
  verifyWebhookSignature() {
    return false;
  }
}

// Real provider integration point: e.g.
//   if (env.PAYMENT_PROVIDER === 'razorpay') return new RazorpayProvider({ apiKey: env.PAYMENT_API_KEY });
// Requires: PAYMENT_PROVIDER=razorpay, PAYMENT_API_KEY, PAYMENT_API_SECRET,
// PAYMENT_WEBHOOK_SECRET (for signature verification) — none of these are
// configured for this deployment, so only the unconfigured provider is wired.
export function getPaymentProvider() {
  if (env.PAYMENT_PROVIDER === 'unconfigured') return new UnconfiguredPaymentProvider();
  throw new Error(`Unsupported PAYMENT_PROVIDER: ${env.PAYMENT_PROVIDER}`);
}
