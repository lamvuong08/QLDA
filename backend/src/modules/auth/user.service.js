import { unauthorized } from '../../utils/AppError.js';
import { safeUser } from './auth.service.js';
export function createUserService(repository) {
  return {
    async get(id) {
      const user = await repository.findById(id);
      if (!user || user.trang_thai !== 1) throw unauthorized();
      return { ...safeUser(user), hoso: await repository.getProfile(id) };
    },
    async update(id, data) {
      if (!await repository.updateProfile(id, data)) throw unauthorized();
      return this.get(id);
    },
  };
}
