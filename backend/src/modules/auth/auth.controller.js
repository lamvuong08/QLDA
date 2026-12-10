import { sendSuccess } from '../../utils/response.js';
export function createControllers(auth, users) {
  return {
    register: async (req, res) => sendSuccess(res, await auth.register(req.body), 'Đăng ký thành công', 201),
    login: async (req, res) => sendSuccess(res, await auth.login(req.body), 'Đăng nhập thành công'),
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
