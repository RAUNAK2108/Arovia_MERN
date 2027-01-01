import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { chatbotMessageSchema } from '../schemas/chatbotSchemas.js';
import * as chatbotService from '../services/chatbotService.js';

// Built as a factory (same pattern as documents.js) so the per-user AI
// rate limiter — built asynchronously at startup once Redis is connected
// (see rateLimit.js / server.js) — can be injected rather than imported
// as a module-level singleton.
export function buildChatbotRouter(aiLimiter) {
  const router = Router();

  router.post(
    '/conversations',
    authenticate,
    aiLimiter,
    validateBody(chatbotMessageSchema),
    asyncHandler(async (req, res) => {
      const { message, language } = req.body;
      res.status(201).json(await chatbotService.sendMessage(req.user._id, { message, language }));
    })
  );

  // This route was previously missing entirely (only GET existed at this
  // path), even though the frontend's api.chatbotSend() has always called
  // it to continue an existing conversation — every follow-up chatbot
  // message was silently 404ing.
  router.post(
    '/conversations/:conversationId/messages',
    authenticate,
    aiLimiter,
    validateBody(chatbotMessageSchema),
    asyncHandler(async (req, res) => {
      const { message, language } = req.body;
      res.status(201).json(
        await chatbotService.sendMessage(req.user._id, {
          conversationId: req.params.conversationId,
          message,
          language,
        })
      );
    })
  );

  router.get(
    '/conversations/:conversationId/messages',
    authenticate,
    asyncHandler(async (req, res) => {
      const { page, pageSize } = req.query;
      res.json(
        await chatbotService.listMessages(req.params.conversationId, req.user._id, {
          page: Number(page) || 1,
          pageSize: Number(pageSize) || 50,
        })
      );
    })
  );

  return router;
}
