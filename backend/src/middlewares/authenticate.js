import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { unauthorized } from '../utils/AppError.js';

/**
 * Doc `Authorization: Bearer <JWT>` va gan req.user = { id, role }.
 * Payload JWT do module auth cap: { sub: user_id, role: 'CUSTOMER' | 'STAFF' | 'ADMIN' }.
 */
export function authenticate(req, _res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw unauthorized();
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    req.user = { id: Number(payload.sub), role: payload.role };
    next();
  } catch {
    throw unauthorized('Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
  }
}
