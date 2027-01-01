import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createAmbulanceDispatchSchema, updateAmbulanceDispatchSchema } from '../schemas/ambulanceDispatchSchemas.js';
import * as dispatchService from '../services/ambulanceDispatchService.js';

const router = Router();
router.get('/', authenticate, asyncHandler(async (req, res) => {
  res.json(await dispatchService.list(req.user, { page: Number(req.query.page) || 1, pageSize: Number(req.query.pageSize) || 50 }));
}));
router.post('/', authenticate, validateBody(createAmbulanceDispatchSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await dispatchService.create(req.body, req.user));
}));
router.patch('/:dispatchId/status', authenticate, validateBody(updateAmbulanceDispatchSchema), asyncHandler(async (req, res) => {
  res.json(await dispatchService.updateStatus(req.params.dispatchId, req.body, req.user));
}));
export default router;
