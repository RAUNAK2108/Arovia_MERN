import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { addCartItemSchema } from '../schemas/cartSchemas.js';
import * as cartService from '../services/cartService.js';

const router = Router();

router.get('/', authenticate, asyncHandler(async (req, res) => {
  res.json(await cartService.getCart(req.user._id));
}));

router.post('/items', authenticate, validateBody(addCartItemSchema), asyncHandler(async (req, res) => {
  const { medicineId, quantity } = req.body;
  res.json(await cartService.addItem(req.user._id, { medicineId, quantity: Number(quantity) || 1 }));
}));

router.delete('/items/:medicineId', authenticate, asyncHandler(async (req, res) => {
  res.json(await cartService.removeItem(req.user._id, req.params.medicineId));
}));

export default router;
