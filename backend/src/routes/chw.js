import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createHomeVisitSchema, updateHomeVisitSchema } from '../schemas/chwSchemas.js';
import * as chwService from '../services/chwService.js';

const router = Router();

router.get('/dashboard', authenticate, asyncHandler(async (req, res) => {
  res.json(await chwService.dashboard(req.user));
}));

router.get('/home-visits', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize, status } = req.query;
  res.json(await chwService.listHomeVisits(req.user, { page: Number(page) || 1, pageSize: Number(pageSize) || 20, status }));
}));

router.post('/home-visits', authenticate, validateBody(createHomeVisitSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await chwService.createHomeVisit(req.body, req.user));
}));

router.patch('/home-visits/:visitId', authenticate, validateBody(updateHomeVisitSchema), asyncHandler(async (req, res) => {
  res.json(await chwService.updateHomeVisit(req.params.visitId, req.body, req.user));
}));

export default router;
