import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createRecordSchema } from '../schemas/recordSchemas.js';
import * as recordService from '../services/recordService.js';

const router = Router();

router.get('/patients/:patientId/timeline', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize, recordType } = req.query;
  res.json(await recordService.getTimeline(req.params.patientId, { page: Number(page) || 1, pageSize: Number(pageSize) || 20, recordType }, req.user));
}));

router.post('/', authenticate, validateBody(createRecordSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await recordService.create(req.body, req.user));
}));

router.post('/:recordId/review', authenticate, asyncHandler(async (req, res) => {
  res.json(await recordService.markReviewed(req.params.recordId, req.user));
}));

export default router;
