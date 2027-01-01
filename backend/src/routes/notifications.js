import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createNotificationSchema } from '../schemas/notificationSchemas.js';
import * as notificationService from '../services/notificationService.js';

const router = Router();

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await notificationService.listForCurrentUser(req.user, { page: Number(page) || 1, pageSize: Number(pageSize) || 20 }));
}));

router.post('/', authenticate, validateBody(createNotificationSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await notificationService.create(req.body, req.user));
}));

export default router;
