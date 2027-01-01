import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createReminderSchema, updateReminderSchema, markDoseSchema } from '../schemas/reminderSchemas.js';
import * as reminderService from '../services/reminderService.js';

const router = Router();

// Literal paths before the generic /:reminderId pattern.
router.get('/today', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await reminderService.todayDoses(req.user, { page: Number(page) || 1, pageSize: Number(pageSize) || 50 }));
}));

router.patch('/doses/:doseId', authenticate, validateBody(markDoseSchema), asyncHandler(async (req, res) => {
  res.json(await reminderService.markDose(req.user, req.params.doseId, req.body.status));
}));

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await reminderService.list(req.user, { page: Number(page) || 1, pageSize: Number(pageSize) || 20 }));
}));

router.post('/', authenticate, validateBody(createReminderSchema), asyncHandler(async (req, res) => {
  const created = await reminderService.create(req.user, req.body);
  res.status(201).json(created);
}));

router.patch('/:reminderId', authenticate, validateBody(updateReminderSchema), asyncHandler(async (req, res) => {
  res.json(await reminderService.update(req.user, req.params.reminderId, req.body));
}));

router.delete('/:reminderId', authenticate, asyncHandler(async (req, res) => {
  await reminderService.remove(req.user, req.params.reminderId);
  res.status(204).send();
}));

export default router;
