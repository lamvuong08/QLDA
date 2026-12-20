// In-memory admin repository over the SAME rows as memoryRepository(), so authenticate sees admin changes.
const safe = ({ user_id, email, ho_ten, sdt, avatar, role, trang_thai, ngay_tao, ngay_cap_nhat }) => ({ user_id, email, ho_ten, sdt, avatar, role, trang_thai, ngay_tao, ngay_cap_nhat });
const fold = s => (s ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export function memoryAdminRepository(rows) {
  return {
    async findById(id) { const u = rows.get(id); return u ? safe(u) : null; },
    async emailExists(email) { return [...rows.values()].some(u => u.email === email); },
    async list(q) {
      const all = [...rows.values()].filter(u => (!q.search || [u.ho_ten, u.email, u.sdt].some(v => fold(v).includes(fold(q.search))))
        && (q.role === undefined || u.role === q.role) && (q.trang_thai === undefined || u.trang_thai === q.trang_thai))
        .sort((a, b) => a.user_id - b.user_id);
      return { data: all.slice((q.page - 1) * q.limit, q.page * q.limit).map(safe), total: all.length };
    },
    async create(data) {
      if ([...rows.values()].some(u => u.email === data.email)) throw Object.assign(new Error('duplicate'), { code: 'ER_DUP_ENTRY' });
      const user_id = Math.max(0, ...rows.keys()) + 1;
      rows.set(user_id, { ...data, user_id, sdt: data.sdt ?? null, avatar: null, trang_thai: 1, reset_token_hash: null, reset_token_expires_at: null });
      return safe(rows.get(user_id));
    },
    async update(id, changes) {
      const u = rows.get(id); if (!u) return { error: 'NOT_FOUND' };
      const role = changes.role ?? u.role, status = changes.trang_thai ?? u.trang_thai;
      const activeAdmins = [...rows.values()].filter(x => x.role === 'ADMIN' && x.trang_thai === 1).length;
      if (u.role === 'ADMIN' && u.trang_thai === 1 && (role !== 'ADMIN' || status !== 1) && activeAdmins <= 1) return { error: 'LAST_ADMIN' };
      Object.assign(u, changes);
      if (changes.trang_thai === 0) { u.reset_token_hash = null; u.reset_token_expires_at = null; }
      return { user: safe(u) };
    },
  };
}
