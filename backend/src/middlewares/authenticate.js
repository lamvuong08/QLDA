import { AppError, unauthorized } from '../utils/AppError.js';
export function createAuthenticate({ repository, tokens, cookies }) {
  return async (req, _res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '');
    const access = (req.authCookies ?? cookies?.readCookies(req))?.access;
    if (access && req.headers.authorization !== undefined) throw new AppError(400, 'AMBIGUOUS_AUTH', 'Chỉ dùng một cách xác thực trong mỗi yêu cầu');
    if (!match && !access) throw unauthorized();
    let payload;
    try { payload = tokens.verify(access ?? match[1]); } catch { throw unauthorized(); }
    const user = await repository.findById(Number(payload.sub));
    if (!user || user.trang_thai !== 1) throw unauthorized();
    // Use the current DB role, not the possibly stale role in the JWT.
    req.user = { id: user.user_id, role: user.role };
    next();
  };
}
