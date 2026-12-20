import { AppError } from '../utils/AppError.js';
export const validate = schema => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ hoặc chứa trường không được phép');
  req.body = result.data;
  next();
};
