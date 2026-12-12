import { Router } from 'express';
import { createCatalogService } from './catalog.service.js';
import { sendSuccess } from '../../utils/response.js';
export function createCatalogRoutes(repository) {
  const router = Router(), service = createCatalogService(repository);
  for (const kind of ['categories','services','packages']) {
    router.get(`/${kind}`, async (req, res) => {
      const result = await service.list(kind, req.query);
      res.json({ success: true, message: 'Thành công', ...result });
    });
    router.get(`/${kind}/:id`, async (req, res) => sendSuccess(res, await service.detail(kind, req.params.id)));
  }
  return router;
}
