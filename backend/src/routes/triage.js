import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createTriageSchema, reviewTriageSchema } from '../schemas/triageSchemas.js';
import * as triageService from '../services/triageService.js';

const router = Router();

// Literal path before the generic pattern.
router.get('/pending-review', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await triageService.listPendingReview(req.user, { page: Number(page) || 1, pageSize: Number(pageSize) || 20 }));
}));

router.get('/patients/:patientId', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await triageService.listForPatient(req.params.patientId, { page: Number(page) || 1, pageSize: Number(pageSize) || 20 }, req.user));
}));

router.post('/', authenticate, validateBody(createTriageSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await triageService.create(req.body, req.user));
}));

router.post('/:triageId/review', authenticate, validateBody(reviewTriageSchema), asyncHandler(async (req, res) => {
  res.json(await triageService.review(req.params.triageId, req.body, req.user));
}));

export default router;
