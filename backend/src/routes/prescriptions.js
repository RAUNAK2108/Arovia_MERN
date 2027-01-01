import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createPrescriptionSchema } from '../schemas/prescriptionSchemas.js';
import * as prescriptionService from '../services/prescriptionService.js';

const router = Router();

router.post('/', authenticate, validateBody(createPrescriptionSchema), asyncHandler(async (req, res) => {
  const created = await prescriptionService.create(req.body, req.user);
  res.status(201).json(created);
}));

router.get('/patients/:patientId', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await prescriptionService.listForPatient(req.params.patientId, { page: Number(page) || 1, pageSize: Number(pageSize) || 20 }, req.user));
}));

router.get('/:prescriptionId', authenticate, asyncHandler(async (req, res) => {
  res.json(await prescriptionService.getForAccess(req.params.prescriptionId, req.user));
}));

export default router;
