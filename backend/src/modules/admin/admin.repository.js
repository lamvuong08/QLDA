import { runInTransaction } from '../../config/database.js';

// Safe columns only: never select password_hash or reset tokens for admin screens.
const columns = 'user_id, email, ho_ten, sdt, avatar, role, trang_thai, ngay_tao, ngay_cap_nhat';
const editable = ['ho_ten', 'sdt', 'role', 'trang_thai'];
export const escapeLike = value => value.replace(/[!%_]/g, c => '!' + c);

export function buildListQuery(q) {
  const conditions = [], values = [];
  if (q.search) {
    conditions.push("(ho_ten LIKE ? ESCAPE '!' OR email LIKE ? ESCAPE '!' OR sdt LIKE ? ESCAPE '!')");
    values.push(...Array(3).fill(`%${escapeLike(q.search)}%`));
  }
  if (q.role !== undefined) { conditions.push('role = ?'); values.push(q.role); }
  if (q.trang_thai !== undefined) { conditions.push('trang_thai = ?'); values.push(q.trang_thai); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return {
    count: `SELECT COUNT(*) AS total FROM \`user\` ${where}`, values,
    list: `SELECT ${columns} FROM \`user\` ${where} ORDER BY user_id ASC LIMIT ? OFFSET ?`,
  };
}

export function createAdminRepository(pool) {
  const findById = async (id, db = pool) => {
    const [rows] = await db.execute(`SELECT ${columns} FROM \`user\` WHERE user_id = ?`, [id]);
    return rows[0] ?? null;
  };
  return {
    findById: id => findById(id),
    async emailExists(email) {
      const [rows] = await pool.execute('SELECT 1 FROM `user` WHERE email = ?', [email]);
      return rows.length > 0;
    },
    async list(q) {
      const sql = buildListQuery(q);
      const [[row]] = await pool.execute(sql.count, sql.values);
      const [data] = await pool.execute(sql.list, [...sql.values, String(q.limit), String((q.page - 1) * q.limit)]);
      return { data, total: Number(row.total) };
    },
    async create(data) {
      const [result] = await pool.execute(
        'INSERT INTO `user` (email, password_hash, ho_ten, sdt, role, trang_thai) VALUES (?, ?, ?, ?, ?, 1)',
        [data.email, data.password_hash, data.ho_ten, data.sdt ?? null, data.role],
      );
      return findById(result.insertId);
    },
    /**
     * Applies admin changes atomically. Returns { user } or { error: 'NOT_FOUND' | 'LAST_ADMIN' }.
     * Active admin rows are locked first, in PK order, so concurrent demote/lock requests serialize
     * instead of both passing the "another admin remains" check.
     */
    async update(id, changes) {
      return runInTransaction(pool, async connection => {
        const [admins] = await connection.execute("SELECT user_id FROM `user` WHERE role = 'ADMIN' AND trang_thai = 1 ORDER BY user_id FOR UPDATE");
        const [targets] = await connection.execute('SELECT user_id, role, trang_thai FROM `user` WHERE user_id = ? FOR UPDATE', [id]);
        const target = targets[0];
        if (!target) return { error: 'NOT_FOUND' };
        const next = { role: changes.role ?? target.role, trang_thai: changes.trang_thai ?? target.trang_thai };
        const removesActiveAdmin = target.role === 'ADMIN' && target.trang_thai === 1 && (next.role !== 'ADMIN' || next.trang_thai !== 1);
        if (removesActiveAdmin && admins.length <= 1) return { error: 'LAST_ADMIN' };
        const keys = editable.filter(key => Object.hasOwn(changes, key));
        // Locking invalidates any pending reset link, so unlocking later cannot revive it.
        const resetSql = changes.trang_thai === 0 ? ', reset_token_hash = NULL, reset_token_expires_at = NULL' : '';
        await connection.execute(
          `UPDATE \`user\` SET ${keys.map(k => `\`${k}\` = ?`).join(', ')}${resetSql} WHERE user_id = ?`,
          [...keys.map(k => changes[k]), id],
        );
        return { user: await findById(id, connection) };
      });
    },
  };
}
