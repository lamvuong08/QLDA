import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const methods = new Set(['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS']);
const apiRoutes = new Set([
  '/api/health', '/auth/csrf', '/auth/register', '/auth/login', '/auth/logout',
  '/auth/forgot-password', '/auth/reset-password', '/auth/workspaces/staff', '/auth/workspaces/admin',
  '/users/me', '/users/me/password', '/categories', '/categories/:id',
  '/services', '/services/:id', '/packages', '/packages/:id', '/services/:id/available-slots',
  '/appointments', '/appointments/:id', '/appointments/:id/cancel',
]);
const errorCodes = new Set([
  'VALIDATION_ERROR', 'INVALID_JSON', 'BODY_TOO_LARGE', 'DUPLICATE_EMAIL',
  'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'RATE_LIMITED', 'INTERNAL_ERROR',
  'INVALID_AUTH_COOKIES', 'INVALID_AUTH_MODE', 'AMBIGUOUS_AUTH', 'CSRF_ORIGIN',
  'CSRF_INVALID', 'JSON_REQUIRED', 'COOKIE_MODE_REQUIRED', 'MAIL_UNAVAILABLE', 'INVALID_RESET_TOKEN',
  'SLOT_UNAVAILABLE', 'BOOKING_BUSY', 'CUSTOMER_SCHEDULE_CONFLICT',
  'CANCELLATION_NOT_ALLOWED', 'IDEMPOTENCY_KEY_CONFLICT',
]);

export const writeRequestLog = entry => console.log(JSON.stringify(entry));

export function requestLogger(write) {
  return (req, res, next) => {
    const requestId = randomUUID();
    const start = performance.now();
    res.set('X-Request-ID', requestId);
    res.once('finish', () => {
      const status = res.statusCode;
      const template = req.route?.path;
      const route = apiRoutes.has(template)
        ? (template === '/api/health' ? template : '/api' + template)
        : 'unmatched';
      const code = status === 429 ? 'RATE_LIMITED' : res.locals.errorCode;
      write({
        time: new Date().toISOString(),
        requestId,
        method: methods.has(req.method) ? req.method : 'OTHER',
        route,
        status,
        durationMs: Math.round((performance.now() - start) * 100) / 100,
        level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
        ...(errorCodes.has(code) ? { code } : {}),
      });
    });
    next();
  };
}
