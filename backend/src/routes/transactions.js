import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import * as paymentService from '../services/paymentService.js';

const router = Router();

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await paymentService.listTransactions(req.user._id, { page: Number(page) || 1, pageSize: Number(pageSize) || 20 }));
}));

export default router;
