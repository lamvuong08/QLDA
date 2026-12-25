import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { sendSuccess } from '../../utils/response.js';
import { AppError } from '../../utils/AppError.js';
import { createChatbotAdminService } from './chatbot-admin.service.js';

const faq = z.strictObject({
  category: z.enum(['general', 'services', 'packages', 'booking', 'policies', 'payment']),
  question: z.string().trim().min(1),
  answer: z.string().trim().min(1),
  visible: z.boolean(),
});
const hasChanges = body => Object.keys(body).length > 0;
const settings = z.strictObject({
  enabled: z.boolean().optional(),
  limitVnd: z.number().int().nonnegative().optional(),
}).refine(hasChanges);
const positive = max => z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(max));
const pagination = z.strictObject({
  page: positive(2147483647).default(1),
  limit: positive(100).default(20),
});

function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'Tham số không hợp lệ');
  return result.data;
}

export function createChatbotAdminRoutes({ pool, authenticate, controls, service = createChatbotAdminService(pool, controls) }) {
  const router = Router();
  router.use(['/faqs', '/chatbot'], (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, authenticate, authorize('ADMIN'));

  router.get('/faqs', async (req, res) =>
    sendSuccess(res, await service.listFaqs(parse(pagination, req.query))));
  router.post('/faqs', validate(faq), async (req, res) =>
    sendSuccess(res, await service.createFaq(req.user.id, req.body), 'Đã thêm FAQ', 201));
  router.patch('/faqs/:id', validate(faq.partial().refine(hasChanges)), async (req, res) =>
    sendSuccess(res, await service.updateFaq(req.user.id, parse(positive(2147483647), req.params.id), req.body)));
  router.get('/chatbot/settings', async (_req, res) => sendSuccess(res, await service.settings()));
  router.patch('/chatbot/settings', validate(settings), async (req, res) =>
    sendSuccess(res, await service.updateSettings(req.user.id, req.body)));
  router.get('/chatbot/logs', async (req, res) =>
    sendSuccess(res, await service.logs(parse(pagination, req.query))));
  router.get('/chatbot/usage', async (_req, res) => sendSuccess(res, await service.usage()));
  return router;
}
