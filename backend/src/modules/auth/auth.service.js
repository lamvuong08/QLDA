import { randomBytes, createHash } from 'node:crypto';
import { hashPassword, comparePassword } from '../../utils/password.js';
import { AppError, unauthorized } from '../../utils/AppError.js';

export function safeUser(user) {
  const { user_id, email, ho_ten, sdt, avatar, role, trang_thai, ngay_tao, ngay_cap_nhat } = user;
  return { user_id, email, ho_ten, sdt, avatar, role, trang_thai, ngay_tao, ngay_cap_nhat };
}
export const hashResetToken = token => createHash('sha256').update(token).digest('hex');

export function createAuthService({ repository, tokens, mailer, config, passwordTools = { hash: hashPassword, compare: comparePassword } }) {
  // Equal bcrypt work for unknown emails; this hash is never a usable account.
  const dummyHash = passwordTools.hash(randomBytes(32).toString('hex'));
  return {
    async register(data) {
      if (await repository.findByEmail(data.email)) throw new AppError(409, 'DUPLICATE_EMAIL', 'Email đã được sử dụng');
      const password_hash = await passwordTools.hash(data.password);
      return safeUser(await repository.create({ email: data.email, ho_ten: data.ho_ten, sdt: data.sdt, password_hash }));
    },
    async login(data) {
      const user = await repository.findByEmail(data.email);
      const valid = await passwordTools.compare(data.password, user?.password_hash ?? await dummyHash);
      if (!valid || !user || user.trang_thai !== 1) throw unauthorized();
      return { access_token: tokens.sign(user), token_type: 'Bearer', user: safeUser(user) };
    },
    async forgot(email) {
      // Disabled service gives the same response for every address, without claiming mail was sent.
      if (!mailer.enabled) throw new AppError(503, 'MAIL_UNAVAILABLE', 'Chức năng khôi phục mật khẩu chưa sẵn sàng');
      const user = await repository.findByEmail(email);
      if (!user || user.trang_thai !== 1) return;
      const token = randomBytes(32).toString('hex');
      const hash = hashResetToken(token);
      if (!await repository.setReset(user.user_id, hash, config.resetMinutes, user.password_hash)) return;
      const url = new URL('/reset-password', config.frontendUrl);
      url.searchParams.set('token', token);
      try { await mailer.sendReset(user.email, url.toString()); }
      catch {
        // Same public response for known/unknown emails; never claim delivery or log the token.
        await repository.clearReset(user.user_id, hash);
      }
    },
    async reset(token, password) {
      const newHash = await passwordTools.hash(password);
      if (!await repository.consumeReset(hashResetToken(token), newHash)) throw new AppError(400, 'INVALID_RESET_TOKEN', 'Liên kết không hợp lệ, đã hết hạn hoặc đã sử dụng');
    },
    async changePassword(id, current, replacement) {
      const user = await repository.findById(id);
      if (!user || user.trang_thai !== 1 || !await passwordTools.compare(current, user.password_hash)) throw unauthorized();
      const newHash = await passwordTools.hash(replacement);
      if (!await repository.changePassword(id, user.password_hash, newHash)) throw unauthorized();
    },
  };
}
