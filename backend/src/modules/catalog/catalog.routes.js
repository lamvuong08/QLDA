import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createCatalogService } from './catalog.service.js';
import { sendSuccess } from '../../utils/response.js';
export function createCatalogRoutes(repository, config) {
  const router = Router(), service = createCatalogService(repository);
  const limiter = rateLimit({
    windowMs: 60_000,
    limit: config.rateLimits?.catalog ?? 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, data: null, code: 'RATE_LIMITED', message: 'Quá nhiều yêu cầu, vui lòng thử lại sau' },
  });
  for (const kind of ['categories','services','packages']) {
    router.get(`/${kind}`, limiter, async (req, res) => {
      const result = await service.list(kind, req.query);
      res.json({ success: true, message: 'Thành công', ...result });
    });
    router.get(`/${kind}/:id`, limiter, async (req, res) => sendSuccess(res, await service.detail(kind, req.params.id)));
  }
  return router;
}
