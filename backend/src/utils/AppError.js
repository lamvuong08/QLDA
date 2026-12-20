export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const unauthorized = () => new AppError(401, 'UNAUTHORIZED', 'Thông tin xác thực không hợp lệ hoặc đã hết hạn');
