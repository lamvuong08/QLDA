import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';
import { sendSuccess } from '../../utils/response.js';
import { createGeminiClient } from '../../services/llm/gemini.client.js';
import { loadChatConfig } from './ai-chat.config.js';
import { createChatRepository } from './ai-chat.repository.js';
import { createChatService } from './ai-chat.service.js';
import { createSpendingGuard } from './budget.js';

// Longer input is accepted and trimmed to 500 characters by guard.js (same limit as the FE chat box).
const chatBody = z.strictObject({
  message: z.string().max(2000),
  history: z.array(z.strictObject({ role: z.enum(['user', 'model']), text: z.string().max(1000) })).max(8).optional(),
});

/** Builds the chat service from .env (Gemini when CHATBOT_ENABLED=true and LLM_API_KEY is set). */
export function createChatServiceFromEnv({ pool, env = process.env, logger = console }) {
  const config = loadChatConfig(env);
  return {
    config,
    service: createChatService({
      repository: createChatRepository(pool), enabled: config.enabled, maxOutputTokens: config.maxOutputTokens, logger,
      llm: config.enabled ? createGeminiClient({ apiKey: config.apiKey, model: config.model, timeoutMs: config.timeoutMs }) : null,
      budget: createSpendingGuard({ limitVnd: config.spendingLimitVnd, inputPricePer1M: config.inputPricePer1M, outputPricePer1M: config.outputPricePer1M }),
    }),
  };
}

/**
 * POST /api/chat — public (guest or signed-in). Website requests use the anonymous/cookie CSRF flow of QLDA-13.
 * Rate limited per IP to protect the LLM budget.
 */
export function createChatRoutes({ service, rateLimitPerMinute = 20 }) {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 60_000, limit: rateLimitPerMinute, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { success: false, data: null, code: 'RATE_LIMITED', message: 'Bạn gửi quá nhiều câu hỏi, vui lòng thử lại sau ít phút' },
  });
  router.post('/chat', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, limiter, validate(chatBody), async (req, res) => {
    sendSuccess(res, await service.ask(req.body), 'Thành công');
  });
  return router;
}
