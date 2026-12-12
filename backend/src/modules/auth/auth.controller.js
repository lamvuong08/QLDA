import { sendSuccess } from '../../utils/response.js';
export function createControllers(auth, users, cookies) {
  return {
    register: async (req, res) => sendSuccess(res, await auth.register(req.body), 'Đăng ký thành công', 201),
    csrf: (req, res) => sendSuccess(res, { csrf_token: cookies.bootstrap(req, res) }),
    login: async (req, res) => {
      const result = await auth.login(req.body);
      if (req.authMode === 'cookie') {
        cookies.setSession(res, result.access_token);
        return sendSuccess(res, { user: result.user }, 'Đăng nhập thành công');
      }
      return sendSuccess(res, result, 'Đăng nhập thành công');
    },
    logout: (_req, res) => { cookies.clear(res); return sendSuccess(res, null, 'Đã đăng xuất khỏi trình duyệt này'); },
    forgot: async (req, res) => {
      await auth.forgot(req.body.email);
      return sendSuccess(res, null, 'Yêu cầu đã được tiếp nhận. Nếu tài khoản đủ điều kiện và email được chuyển phát, bạn sẽ nhận liên kết khôi phục.');
    },
    reset: async (req, res) => { await auth.reset(req.body.token, req.body.password); return sendSuccess(res, null, 'Đặt lại mật khẩu thành công'); },
    get: async (req, res) => sendSuccess(res, await users.get(req.user.id)),
    update: async (req, res) => sendSuccess(res, await users.update(req.user.id, req.body)),
    change: async (req, res) => { await auth.changePassword(req.user.id, req.body.current_password, req.body.new_password); return sendSuccess(res, null, 'Đổi mật khẩu thành công'); },
  };
}
