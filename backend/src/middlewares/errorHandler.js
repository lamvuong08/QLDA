import { AppError } from '../utils/AppError.js';
export function errorHandler(error, _req, res, _next) {
  if (res.headersSent) return res.destroy();
  let known = error instanceof AppError ? error : null;
  if (error?.type === 'entity.parse.failed') known = new AppError(400, 'INVALID_JSON', 'Nội dung JSON không hợp lệ');
  if (error?.type === 'entity.too.large') known = new AppError(413, 'BODY_TOO_LARGE', 'Dữ liệu gửi quá lớn');
  if (error?.code === 'ER_DUP_ENTRY') known = new AppError(409, 'DUPLICATE_EMAIL', 'Email đã được sử dụng');
  // The request logger only reads a known public code, never the original error.
  res.locals.errorCode = known?.code ?? 'INTERNAL_ERROR';
  res.status(known?.status ?? 500).json({ success: false, data: null, code: known?.code ?? 'INTERNAL_ERROR', message: known?.message ?? 'Lỗi hệ thống, vui lòng thử lại sau' });
}
