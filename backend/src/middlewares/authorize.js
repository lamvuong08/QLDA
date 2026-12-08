import { forbidden } from '../utils/AppError.js';

/** Chi cho phep cac role liet ke; dung sau authenticate. */
export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      throw forbidden();
    }
    next();
  };
}
