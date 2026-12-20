import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { registerSchema, loginSchema, forgotSchema, resetSchema, profileSchema, changeSchema } from './auth.validation.js';
export function createAuthRoutes({ controllers: c, authenticate, config, cookies }) {
  const router = Router();
  const limiter = limit => rateLimit({
    windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { success: false, data: null, code: 'RATE_LIMITED', message: 'Quá nhiều yêu cầu, vui lòng thử lại sau' },
  });
  // Per-app stores: tests and different app instances never share counters.
  router.get('/auth/csrf', c.csrf);
  router.post('/auth/logout', c.logout);
  router.get('/auth/workspaces/staff', authenticate, authorize('STAFF'), c.get);
  router.get('/auth/workspaces/admin', authenticate, authorize('ADMIN'), c.get);
  router.post('/auth/register', limiter(config.rateLimits?.register ?? 20), validate(registerSchema), c.register);
  router.post('/auth/login', limiter(config.rateLimits?.login ?? 10), cookies.requireCookieBrowserLogin, validate(loginSchema), c.login);
  router.post('/auth/forgot-password', limiter(config.rateLimits?.forgot ?? 5), validate(forgotSchema), c.forgot);
  router.post('/auth/reset-password', limiter(config.rateLimits?.reset ?? 10), validate(resetSchema), c.reset);
  router.get('/users/me', authenticate, c.get);
  router.patch('/users/me/password', limiter(config.rateLimits?.change ?? 10), authenticate, validate(changeSchema), c.change);
  router.patch('/users/me', authenticate, validate(profileSchema), c.update);
  return router;
}
