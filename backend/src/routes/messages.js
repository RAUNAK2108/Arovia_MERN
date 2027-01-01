import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { sendMessageSchema } from '../schemas/messageSchemas.js';
import * as messageService from '../services/messageService.js';

const router = Router();

router.get('/contacts', authenticate, asyncHandler(async (req, res) => {
  res.json(await messageService.getCareContacts(req.user));
}));

router.post('/', authenticate, validateBody(sendMessageSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await messageService.send(req.body, req.user));
}));

router.get('/conversations/:otherUserId', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  res.json(await messageService.listConversation(req.params.otherUserId, req.user, { page: Number(page) || 1, pageSize: Number(pageSize) || 50 }));
}));

router.post('/:messageId/read', authenticate, asyncHandler(async (req, res) => {
  res.json(await messageService.markRead(req.params.messageId, req.user));
}));

export default router;
