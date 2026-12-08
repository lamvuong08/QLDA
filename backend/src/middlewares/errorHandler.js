import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/response.js';

const MYSQL_DUPLICATE_ENTRY = 'ER_DUP_ENTRY';

export function notFoundHandler(_req, res) {
  sendError(res, 404, 'Không tìm thấy đường dẫn yêu cầu');
}

/** Xu ly loi tap trung: khong lo stack trace ra client. */
export function errorHandler(error, _req, res, _next) {
  if (error instanceof AppError) {
    return sendError(res, error.status, error.message, error.errors);
  }
  if (error.code === MYSQL_DUPLICATE_ENTRY) {
    return sendError(res, 409, 'Dữ liệu bị trùng, vui lòng thử lại');
  }
  if (error.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Nội dung JSON không hợp lệ');
  }

  console.error(error);
  return sendError(res, 500, 'Lỗi hệ thống, vui lòng thử lại sau');
}
