import { AppError } from '../../utils/AppError.js';
import { hashPassword } from '../../utils/password.js';
import { parseListQuery, parseUserId } from './admin.validation.js';

const notFound = () => new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản');

export function createAdminService({ repository, hash = hashPassword }) {
  return {
    async list(input) {
      const q = parseListQuery(input);
      const { data, total } = await repository.list(q);
      return { data, pagination: { page: q.page, limit: q.limit, total, total_pages: Math.ceil(total / q.limit) } };
    },
    async detail(rawId) {
      const user = await repository.findById(parseUserId(rawId));
      if (!user) throw notFound();
      return user;
    },
    async create(data) {
      if (await repository.emailExists(data.email)) throw new AppError(409, 'DUPLICATE_EMAIL', 'Email đã được sử dụng');
      const { password, ...account } = data;
      return repository.create({ ...account, password_hash: await hash(password) });
    },
    async update(actorId, rawId, changes) {
      const id = parseUserId(rawId);
      // An admin may edit their own name/phone, but never demote or lock themselves.
      const selfAccess = id === actorId && ((changes.role !== undefined && changes.role !== 'ADMIN') || changes.trang_thai === 0);
      if (selfAccess) throw new AppError(409, 'SELF_ACCESS_CHANGE', 'Không thể tự hạ quyền hoặc tự khóa tài khoản đang đăng nhập');
      const result = await repository.update(id, changes);
      if (result.error === 'NOT_FOUND') throw notFound();
      if (result.error === 'LAST_ADMIN') throw new AppError(409, 'LAST_ADMIN', 'Hệ thống cần ít nhất một quản trị viên đang hoạt động');
      return result.user;
    },
  };
}
