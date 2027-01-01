import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createReferralSchema, respondReferralSchema } from '../schemas/referralSchemas.js';
import * as referralService from '../services/referralService.js';

const router = Router();

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize, status, direction } = req.query;
  res.json(await referralService.list(req.user, { page: Number(page) || 1, pageSize: Number(pageSize) || 20, status, direction }));
}));

router.post('/', authenticate, validateBody(createReferralSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await referralService.create(req.body, req.user));
}));

router.get('/:referralId', authenticate, asyncHandler(async (req, res) => {
  res.json(await referralService.getForAccess(req.params.referralId, req.user));
}));

router.post('/:referralId/respond', authenticate, validateBody(respondReferralSchema), asyncHandler(async (req, res) => {
  res.json(await referralService.respond(req.params.referralId, req.body, req.user));
}));

export default router;
