import { Router } from 'express';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { sendSuccess } from '../../utils/response.js';
import { createCatalogAdminService } from './catalog.admin.service.js';
import { createPackageSchema, createServiceSchema, updatePackageSchema, updateServiceSchema } from './catalog.admin.validation.js';

/**
 * QLDA-22 (WBS 1.10.3.7): ADMIN management of services and treatment packages — add, edit, hide/show.
 * Mounted at /api/admin. Each route carries its own guard so other /api/admin/* routers are unaffected.
 */
export function createCatalogAdminRoutes({ repository, authenticate }) {
  const router = Router(), service = createCatalogAdminService(repository);
  const admin = [(_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, authenticate, authorize('ADMIN')];
  const schemas = { services: [createServiceSchema, updateServiceSchema], packages: [createPackageSchema, updatePackageSchema] };
  const created = { services: 'Đã thêm dịch vụ', packages: 'Đã thêm gói liệu trình' };

  router.get('/categories', ...admin, async (_req, res) => sendSuccess(res, await service.listCategories()));
  for (const kind of ['services', 'packages']) {
    const [createSchema, updateSchema] = schemas[kind];
    router.get(`/${kind}`, ...admin, async (req, res) => res.json({ success: true, message: 'Thành công', ...await service.list(kind, req.query) }));
    router.get(`/${kind}/:id`, ...admin, async (req, res) => sendSuccess(res, await service.detail(kind, req.params.id)));
    router.post(`/${kind}`, ...admin, validate(createSchema), async (req, res) => {
      const row = await service.create(kind, req.body);
      res.location(`/api/admin/${kind}/${row[kind === 'services' ? 'dichvu_id' : 'goi_id']}`);
      sendSuccess(res, row, created[kind], 201);
    });
    router.patch(`/${kind}/:id`, ...admin, validate(updateSchema), async (req, res) => sendSuccess(res, await service.update(kind, req.params.id, req.body), 'Đã cập nhật'));
  }
  return router;
}
