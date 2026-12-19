import { hashPassword, comparePassword } from '../../src/utils/password.js';
export const config = {
  nodeEnv: 'test', jwtSecret: 'unit-test-only-secret-never-use-in-production-28', jwtExpiresIn: '1h',
  corsOrigin: 'http://localhost:5173', frontendUrl: 'http://localhost:5173', resetMinutes: 15,
  rateLimits: { login: 100, register: 100, forgot: 100, reset: 100, change: 100 },
};
export const passwordTools = { hash: value => hashPassword(value, 4), compare: comparePassword };
export function memoryRepository() {
  const rows = new Map(), profiles = new Map(); let seq = 0;
  return {
    rows, profiles,
    async findByEmail(email) { return [...rows.values()].find(u => u.email === email) ?? null; },
    async findById(id) { return rows.get(id) ?? null; },
    async create(data) {
      if ([...rows.values()].some(u => u.email === data.email)) throw Object.assign(new Error('duplicate'), { code: 'ER_DUP_ENTRY' });
      const row = { ...data, user_id: ++seq, role: 'CUSTOMER', trang_thai: 1, avatar: null, sdt: data.sdt ?? null, reset_token_hash: null, reset_token_expires_at: null };
      rows.set(seq, row); return row;
    },
    async getProfile(id) { return profiles.get(id) ?? null; },
    async updateProfile(id, data) {
      const u = rows.get(id); if (!u || u.trang_thai !== 1) return false;
      const p = profiles.get(id) ?? {};
      for (const [key, value] of Object.entries(data)) { if (['ho_ten', 'sdt', 'avatar'].includes(key)) u[key] = value; else p[key] = value; }
      if (Object.keys(p).length) profiles.set(id, p); return true;
    },
    async setReset(id, hash, minutes, oldHash) {
      const u = rows.get(id); if (!u || u.trang_thai !== 1 || u.password_hash !== oldHash) return false;
      u.reset_token_hash = hash; u.reset_token_expires_at = Date.now() + minutes * 60000; return true;
    },
    async clearReset(id, hash) { const u = rows.get(id); if (u?.reset_token_hash === hash) { u.reset_token_hash = null; u.reset_token_expires_at = null; } },
    async consumeReset(hash, newHash) {
      const u = [...rows.values()].find(u => u.reset_token_hash === hash && u.reset_token_expires_at > Date.now() && u.trang_thai === 1);
      if (!u) return false;
      u.password_hash = newHash; u.reset_token_hash = null; u.reset_token_expires_at = null; return true;
    },
    async changePassword(id, oldHash, newHash) {
      const u = rows.get(id); if (!u || u.trang_thai !== 1 || u.password_hash !== oldHash) return false;
      u.password_hash = newHash; u.reset_token_hash = null; u.reset_token_expires_at = null; return true;
    },
  };
}
export function captureMailer() { return { enabled: true, messages: [], async sendReset(email, url) { this.messages.push({ email, url }); } }; }
