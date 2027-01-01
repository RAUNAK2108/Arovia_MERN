import { Transaction } from '../models/Transaction.js';
import { Order } from '../models/Order.js';
import { NotFoundError, NotImplementedError } from '../utils/errors.js';
import { getPaymentProvider } from '../payments/provider.js';
import { recordAudit } from './auditService.js';

export async function initiatePayment(userId, { orderId, method = 'UPI' }) {
  const order = await Order.findOne({ _id: orderId, userId });
  if (!order) throw new NotFoundError('Order not found.');

  const provider = getPaymentProvider();
  const result = await provider.initiate({ amount: order.totalAmount, method });

  const transaction = await Transaction.create({
    userId, orderId: order._id, gateway: result.gateway, gatewayReference: result.gatewayReference,
    amount: order.totalAmount, method, status: result.status,
  });

  await recordAudit({
    actorUserId: userId, action: 'PAYMENT_INITIATED', resourceType: 'transaction',
    resourceId: transaction._id.toString(), metadata: { orderId: order._id.toString(), gateway: result.gateway },
  });

  return { transactionId: transaction._id.toString(), gateway: result.gateway, status: result.status, checkoutUrl: result.checkoutUrl, message: result.message };
}

export async function listTransactions(userId, { page = 1, pageSize = 20 }) {
  const query = { userId };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Transaction.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    Transaction.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

// Deliberately unimplemented, same as the original backend: mutating
// transaction state from a webhook without verifying the gateway's
// signature is a real financial-integrity risk, and no real gateway
// (with a real webhook secret) is configured for this deployment.
export async function handlePaymentWebhook() {
  throw new NotImplementedError('Payment gateway webhook verification is not configured for this deployment.');
}
