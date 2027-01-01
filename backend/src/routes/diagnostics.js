import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createDiagnosticSchema, submitDiagnosticResultSchema } from '../schemas/diagnosticSchemas.js';
import * as diagnosticService from '../services/diagnosticService.js';

const router = Router();

router.get('/patients/:patientId', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await diagnosticService.listForPatient(req.params.patientId, { page: Number(page) || 1, pageSize: Number(pageSize) || 20 }, req.user));
}));

router.post('/', authenticate, validateBody(createDiagnosticSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await diagnosticService.create(req.body, req.user));
}));

router.post('/:orderId/result', authenticate, validateBody(submitDiagnosticResultSchema), asyncHandler(async (req, res) => {
  res.json(await diagnosticService.submitResult(req.params.orderId, req.body, req.user));
}));

export default router;
