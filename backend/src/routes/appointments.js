import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createAppointmentSchema, updateAppointmentSchema } from '../schemas/appointmentSchemas.js';
import * as appointmentService from '../services/appointmentService.js';

const router = Router();

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  const result = await appointmentService.listForCurrentUser(
    { page: Number(page) || 1, pageSize: Number(pageSize) || 20 },
    req.user
  );
  res.json(result);
}));

router.post('/', authenticate, validateBody(createAppointmentSchema), asyncHandler(async (req, res) => {
  const appointment = await appointmentService.create(req.body, req.user);
  res.status(201).json(appointment);
}));

router.get('/:appointmentId', authenticate, asyncHandler(async (req, res) => {
  const appointment = await appointmentService.getForAccess(req.params.appointmentId, req.user);
  res.json(appointment);
}));

router.patch('/:appointmentId', authenticate, validateBody(updateAppointmentSchema), asyncHandler(async (req, res) => {
  const appointment = await appointmentService.update(req.params.appointmentId, req.body, req.user);
  res.json(appointment);
}));

export default router;
