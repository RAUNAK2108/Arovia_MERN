import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { initiateCallSchema, updateCallStatusSchema } from '../schemas/callSchemas.js';
import * as callService from '../services/callService.js';

const router = Router();

router.post('/', authenticate, validateBody(initiateCallSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await callService.initiate(req.body, req.user));
}));

router.post('/:callId/status', authenticate, validateBody(updateCallStatusSchema), asyncHandler(async (req, res) => {
  res.json(await callService.updateStatus(req.params.callId, req.query.status || req.body.status, req.user));
}));

router.get('/patients/:patientId', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await callService.listForPatient(req.params.patientId, { page: Number(page) || 1, pageSize: Number(pageSize) || 20 }, req.user));
}));

export default router;
