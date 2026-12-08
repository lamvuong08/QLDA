/** Loi nghiep vu co HTTP status; errorHandler tra message (va errors neu co) cho client. */
export class AppError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export const badRequest = (message) => new AppError(400, message);
export const unauthorized = (message = 'Vui lòng đăng nhập') => new AppError(401, message);
export const forbidden = (message = 'Bạn không có quyền thực hiện thao tác này') =>
  new AppError(403, message);
export const notFound = (message) => new AppError(404, message);
export const conflict = (message) => new AppError(409, message);
