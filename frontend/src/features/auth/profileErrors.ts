import { ApiError } from '../../services/apiClient.ts';
import { getCurrentUser } from './auth.api.ts';

export function profileUpdateFailure(error: unknown): {
  message: string;
  sessionExpired: boolean;
  forbidden: boolean;
} {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return {
        sessionExpired: true,
        forbidden: false,
        message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      };
    }
    if (error.code === 'TIMEOUT') {
      return {
        sessionExpired: false,
        forbidden: false,
        message: 'Chưa nhận được phản hồi kịp thời. Thông tin có thể đã được lưu; hãy tải lại trang để kiểm tra trước khi gửi lại.',
      };
    }
    if (error.status === 0) {
      return {
        sessionExpired: false,
        forbidden: false,
        message: 'Không kết nối được máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.',
      };
    }
    if (error.status === 429) {
      return {
        sessionExpired: false,
        forbidden: false,
        message: 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng chờ ít phút rồi thử lại.',
      };
    }
    if (error.status === 403 && error.code.startsWith('CSRF_')) {
      return {
        sessionExpired: false,
        forbidden: false,
        message: 'Yêu cầu bảo vệ phiên chưa hợp lệ. Vui lòng tải lại trang và thử lại.',
      };
    }
    if (error.status === 403) {
      return {
        sessionExpired: false,
        forbidden: true,
        message: 'Bạn không có quyền thực hiện thao tác này.',
      };
    }
    if (error.status === 400) {
      return {
        sessionExpired: false,
        forbidden: false,
        message: 'Thông tin hồ sơ chưa hợp lệ. Vui lòng kiểm tra lại.',
      };
    }
  }
  return {
    sessionExpired: false,
    forbidden: false,
    message: 'Chưa thể cập nhật hồ sơ lúc này. Vui lòng thử lại sau.',
  };
}

export function changePasswordFailure(error: unknown): { message: string } {
  if (error instanceof ApiError) {
    if (error.code === 'TIMEOUT') {
      return {
        message: 'Chưa nhận được phản hồi kịp thời. Mật khẩu có thể đã được đổi; hãy thử đăng nhập lại bằng mật khẩu mới.',
      };
    }
    if (error.status === 0) {
      return {
        message: 'Không kết nối được máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.',
      };
    }
    if (error.status === 429) {
      return {
        message: 'Bạn đã đổi mật khẩu quá nhiều lần. Vui lòng chờ 15 phút rồi thử lại.',
      };
    }
    if (error.status === 403 && error.code.startsWith('CSRF_')) {
      return {
        message: 'Yêu cầu bảo vệ phiên chưa hợp lệ. Vui lòng tải lại trang và thử lại.',
      };
    }
    if (error.status === 400) {
      return {
        message: 'Thông tin mật khẩu chưa hợp lệ. Vui lòng kiểm tra lại.',
      };
    }
  }
  return {
    message: 'Chưa thể đổi mật khẩu lúc này. Vui lòng thử lại sau.',
  };
}

/**
 * Disambiguates 401 from `PATCH /users/me/password`:
 * - Probes `GET /users/me` (`verifySession`):
 *   - 200 OK -> wrong current password ("Mật khẩu hiện tại không đúng."), keep session alive.
 *   - 401 -> session actually expired (`sessionExpired: true`).
 *   - Network / other error -> report inability to verify session and allow retry without logging out.
 */
export async function resolveChangePasswordFailure(
  error: unknown,
  verifySession: () => Promise<unknown> = () => getCurrentUser(),
): Promise<{ message: string; sessionExpired: boolean }> {
  if (error instanceof ApiError && error.status === 401) {
    try {
      await verifySession();
      return {
        sessionExpired: false,
        message: 'Mật khẩu hiện tại không đúng.',
      };
    } catch (probeError) {
      if (probeError instanceof ApiError && probeError.status === 401) {
        return {
          sessionExpired: true,
          message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        };
      }
      return {
        sessionExpired: false,
        message: 'Chưa kiểm tra được phiên đăng nhập do lỗi kết nối. Vui lòng thử lại.',
      };
    }
  }

  return {
    sessionExpired: false,
    message: changePasswordFailure(error).message,
  };
}
