import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { checkoutSchema, initiatePaymentSchema } from '../schemas/orderSchemas.js';
import * as orderService from '../services/orderService.js';
import * as paymentService from '../services/paymentService.js';

const router = Router();

router.post('/checkout', authenticate, validateBody(checkoutSchema), asyncHandler(async (req, res) => {
  const { mode, deliveryAddress, pharmacyId } = req.body;
  const order = await orderService.checkout(req.user._id, { mode, deliveryAddress, pharmacyId });
  res.status(201).json(order);
}));

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await orderService.listOrders(req.user._id, { page: Number(page) || 1, pageSize: Number(pageSize) || 20 }));
}));

router.post('/payments/initiate', authenticate, validateBody(initiatePaymentSchema), asyncHandler(async (req, res) => {
  const { orderId, method } = req.body;
  res.json(await paymentService.initiatePayment(req.user._id, { orderId, method }));
}));

router.post('/payments/webhook', asyncHandler(async (req, res) => {
  await paymentService.handlePaymentWebhook();
  res.status(202).send();
}));

// Generic :orderId route must come LAST among GETs — otherwise it would
// swallow the literal /payments/* paths above (Express matches route
// patterns in registration order).
router.get('/:orderId', authenticate, asyncHandler(async (req, res) => {
  res.json(await orderService.getOrder(req.user._id, req.params.orderId));
}));

export default router;
