import { ApiError } from '../../services/apiClient.ts';

const resetTokenPattern = /^[a-f0-9]{64}$/;

export function isValidResetToken(token: string | null | undefined): token is string {
  return typeof token === 'string' && resetTokenPattern.test(token);
}

export function forgotPasswordFailure(error: unknown): { message: string } {
  if (error instanceof ApiError) {
    if (error.status === 503 && error.code === 'MAIL_UNAVAILABLE') {
      return { message: 'Chức năng gửi email khôi phục hiện chưa sẵn sàng. Vui lòng thử lại sau hoặc liên hệ trực tiếp An Mộc Spa.' };
    }
    if (error.code === 'TIMEOUT') {
      return { message: 'Chưa nhận được phản hồi kịp thời. Email khôi phục có thể đã được gửi; hãy kiểm tra hộp thư trước khi gửi lại.' };
    }
    if (error.status === 0) {
      return { message: 'Không kết nối được máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.' };
    }
    if (error.status === 429) {
      return { message: 'Bạn đã gửi yêu cầu khôi phục quá nhiều lần. Vui lòng chờ 15 phút rồi thử lại.' };
    }
    if (error.status === 403 && error.code.startsWith('CSRF_')) {
      return { message: 'Yêu cầu bảo vệ phiên chưa hợp lệ. Vui lòng tải lại trang và thử lại.' };
    }
    if (error.status === 400) {
      return { message: 'Địa chỉ email chưa hợp lệ. Vui lòng kiểm tra lại.' };
    }
  }
  return { message: 'Chưa thể gửi yêu cầu khôi phục mật khẩu lúc này. Vui lòng thử lại sau.' };
}

export function resetPasswordFailure(error: unknown): { message: string; invalidToken: boolean } {
  if (error instanceof ApiError) {
    if (error.status === 400 && error.code === 'INVALID_RESET_TOKEN') {
      return {
        invalidToken: true,
        message: 'Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu liên kết mới.',
      };
    }
    if (error.code === 'TIMEOUT') {
      return {
        invalidToken: false,
        message: 'Chưa nhận được phản hồi kịp thời. Mật khẩu có thể đã được đổi; hãy thử đăng nhập trước khi gửi lại.',
      };
    }
    if (error.status === 0) {
      return {
        invalidToken: false,
        message: 'Không kết nối được máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.',
      };
    }
    if (error.status === 429) {
      return {
        invalidToken: false,
        message: 'Bạn đã thử đặt lại mật khẩu quá nhiều lần. Vui lòng chờ 15 phút rồi thử lại.',
      };
    }
    if (error.status === 403 && error.code.startsWith('CSRF_')) {
      return {
        invalidToken: false,
        message: 'Yêu cầu bảo vệ phiên chưa hợp lệ. Vui lòng tải lại trang và thử lại.',
      };
    }
    if (error.status === 400) {
      return {
        invalidToken: false,
        message: 'Thông tin mật khẩu mới chưa hợp lệ. Vui lòng kiểm tra lại.',
      };
    }
  }
  return {
    invalidToken: false,
    message: 'Chưa thể đặt lại mật khẩu lúc này. Vui lòng thử lại sau.',
  };
}
