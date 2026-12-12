import { unauthorized } from '../utils/AppError.js';
export function createAuthenticate({ repository, tokens }) {
  return async (req, _res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '');
    if (!match) throw unauthorized();
    let payload;
    try { payload = tokens.verify(match[1]); } catch { throw unauthorized(); }
    const user = await repository.findById(Number(payload.sub));
    if (!user || user.trang_thai !== 1) throw unauthorized();
    // Use the current DB role, not the possibly stale role in the JWT.
    req.user = { id: user.user_id, role: user.role };
    next();
  };
}
