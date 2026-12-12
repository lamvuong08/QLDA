import { Router } from 'express';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { sendSuccess } from '../../utils/response.js';
import { createAdminService } from './admin.service.js';
import { createAccountSchema, updateAccountSchema } from './admin.validation.js';

// Mounted at /api/admin/users. Every route requires a valid JWT AND the current DB role ADMIN.
export function createAdminRoutes({ repository, authenticate, hash }) {
  const router = Router(), service = createAdminService({ repository, hash });
  // Account data must not be cached by the browser (same policy QLDA-13 applies to /auth and /users).
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.use(authenticate, authorize('ADMIN'));
  router.get('/', async (req, res) => {
    const result = await service.list(req.query);
    res.json({ success: true, message: 'Thành công', ...result });
  });
  router.get('/:id', async (req, res) => sendSuccess(res, await service.detail(req.params.id)));
  router.post('/', validate(createAccountSchema), async (req, res) => sendSuccess(res, await service.create(req.body), 'Tạo tài khoản thành công', 201));
  router.patch('/:id', validate(updateAccountSchema), async (req, res) => sendSuccess(res, await service.update(req.user.id, req.params.id, req.body), 'Cập nhật tài khoản thành công'));
  return router;
}
