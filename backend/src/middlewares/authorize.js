import { AppError, unauthorized } from '../utils/AppError.js';
export function authorize(...roles) {
  if (!roles.length || roles.some(role => !['CUSTOMER', 'STAFF', 'ADMIN'].includes(role))) throw new Error('Invalid allowed roles');
  return (req, _res, next) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
    next();
  };
}
