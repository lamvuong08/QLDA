import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { AppError } from '../utils/AppError.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const csrfLifetime = 15 * 60;
const equal = (a, b) => {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

export function createCookieSession(config, tokens) {
  const secure = config.nodeEnv === 'production';
  const names = { access: secure ? '__Host-spa_access' : 'spa_access', csrf: secure ? '__Host-spa_csrf' : 'spa_csrf' };
  const options = { httpOnly: true, secure, sameSite: 'strict', path: '/' };
  const key = createHmac('sha256', config.jwtSecret).update('moc-an-spa:csrf:v1').digest();
  const binding = access => createHash('sha256').update(access ?? 'anonymous').digest('hex');
  const signature = (nonce, expires, access) => createHmac('sha256', key).update(JSON.stringify([nonce, expires, binding(access)])).digest('base64url');
  const now = () => Math.floor(Date.now() / 1000);

  function readCookies(req) {
    const cookies = {};
    for (const part of (req.headers.cookie ?? '').split(';')) {
      const index = part.indexOf('=');
      if (index < 0) continue;
      const name = part.slice(0, index).trim();
      const field = Object.keys(names).find(k => names[k] === name);
      if (!field) continue;
      if (Object.hasOwn(cookies, field)) throw new AppError(400, 'INVALID_AUTH_COOKIES', 'Cookie xác thực không hợp lệ');
      let value;
      try { value = decodeURIComponent(part.slice(index + 1).trim()); } catch { throw new AppError(400, 'INVALID_AUTH_COOKIES', 'Cookie xác thực không hợp lệ'); }
      if (!value || value.length > 4096) throw new AppError(400, 'INVALID_AUTH_COOKIES', 'Cookie xác thực không hợp lệ');
      cookies[field] = value;
    }
    return cookies;
  }
  function validCsrf(value, access) {
    if (typeof value !== 'string' || !/^[a-f0-9]{64}\.[0-9]{10,11}\.[A-Za-z0-9_-]{43}$/.test(value)) return false;
    const [nonce, rawExpires, mac] = value.split('.');
    const expires = Number(rawExpires);
    return Number.isSafeInteger(expires) && expires > now() && expires <= now() + csrfLifetime && equal(mac, signature(nonce, expires, access));
  }
  function issueCsrf(res, access) {
    const nonce = randomBytes(32).toString('hex'), expires = now() + csrfLifetime;
    const token = `${nonce}.${expires}.${signature(nonce, expires, access)}`;
    res.cookie(names.csrf, token, { ...options, maxAge: csrfLifetime * 1000 });
    return token;
  }
  function trustedOrigin(req) {
    // Exact origin, no suffix matching and no wildcard. Required even for login/logout.
    if (req.headers.origin !== config.corsOrigin || req.headers['sec-fetch-site'] === 'cross-site') throw new AppError(403, 'CSRF_ORIGIN', 'Nguồn gửi yêu cầu không hợp lệ');
  }
  return {
    names,
    readCookies,
    validCsrf,
    prepare(req, _res, next) {
      req.authCookies = readCookies(req);
      const requested = req.headers['x-auth-mode'];
      if (requested !== undefined && !['cookie', 'bearer'].includes(requested)) throw new AppError(400, 'INVALID_AUTH_MODE', 'Chế độ xác thực không hợp lệ');
      const bearerHeader = req.headers.authorization !== undefined;
      if ((req.authCookies.access && bearerHeader) || (bearerHeader && requested === 'cookie') || (req.authCookies.access && requested === 'bearer')) throw new AppError(400, 'AMBIGUOUS_AUTH', 'Chỉ dùng một cách xác thực trong mỗi yêu cầu');
      req.authMode = bearerHeader ? 'bearer' : requested ?? (req.headers.origin || req.authCookies.access || req.authCookies.csrf ? 'cookie' : 'bearer');
      next();
    },
    protect(req, _res, next) {
      if (!safeMethods.has(req.method) && req.authMode === 'cookie') {
        trustedOrigin(req);
        const supplied = req.headers['x-csrf-token'], stored = req.authCookies.csrf;
        if (typeof supplied !== 'string' || supplied.length > 256 || typeof stored !== 'string' || !equal(supplied, stored) || !validCsrf(supplied, req.authCookies.access)) throw new AppError(403, 'CSRF_INVALID', 'Phiên bảo vệ yêu cầu đã hết hạn hoặc không hợp lệ. Vui lòng thử lại.');
        if (!req.is('application/json')) throw new AppError(415, 'JSON_REQUIRED', 'Yêu cầu cần sử dụng JSON');
      }
      next();
    },
    bootstrap(req, res) {
      trustedOrigin(req);
      res.set('Cache-Control', 'no-store');
      const stored = req.authCookies.csrf;
      return validCsrf(stored, req.authCookies.access) ? stored : issueCsrf(res, req.authCookies.access);
    },
    requireCookieBrowserLogin(req, _res, next) {
      if (req.headers.origin && req.authMode !== 'cookie') throw new AppError(400, 'COOKIE_MODE_REQUIRED', 'Website cần sử dụng chế độ cookie');
      next();
    },
    setSession(res, token) {
      const claims = tokens.verify(token);
      const maxAge = Math.max(0, claims.exp * 1000 - Date.now());
      res.cookie(names.access, token, { ...options, maxAge });
      issueCsrf(res, token); // Rotate the anonymous token; bind the new token to this JWT.
    },
    clear(res) {
      res.clearCookie(names.access, options);
      res.clearCookie(names.csrf, options);
    },
  };
}
