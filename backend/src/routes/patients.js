import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createPatientSchema, updatePatientSchema, transferPatientSchema } from '../schemas/patientSchemas.js';
import * as patientService from '../services/patientService.js';

const router = Router();

// Must be registered BEFORE /:patientId so "me" doesn't get parsed as an id.
router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const patient = await patientService.getMyRecord(req.user);
  res.json(patient);
}));

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize, facilityId, status, search } = req.query;
  const result = await patientService.list(
    { page: Number(page) || 1, pageSize: Number(pageSize) || 20, facilityId, status, search },
    req.user
  );
  res.json(result);
}));

router.post('/', authenticate, validateBody(createPatientSchema), asyncHandler(async (req, res) => {
  const patient = await patientService.create(req.body, req.user);
  res.status(201).json(patient);
}));

router.get('/:patientId', authenticate, asyncHandler(async (req, res) => {
  const patient = await patientService.getForAccess(req.params.patientId, req.user);
  res.json(patient);
}));

router.patch('/:patientId', authenticate, validateBody(updatePatientSchema), asyncHandler(async (req, res) => {
  const patient = await patientService.update(req.params.patientId, req.body, req.user);
  res.json(patient);
}));

// Dedicated transfer workflow — see patientService.transfer() for why
// this is separate from the ordinary PATCH above rather than just
// another field on it.
router.post('/:patientId/transfer', authenticate, validateBody(transferPatientSchema), asyncHandler(async (req, res) => {
  const patient = await patientService.transfer(req.params.patientId, req.body, req.user);
  res.json(patient);
}));

export default router;
