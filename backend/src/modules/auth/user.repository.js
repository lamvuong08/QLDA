import { runInTransaction } from '../../config/database.js';
const accountKeys = ['ho_ten', 'sdt', 'avatar'];
const profileKeys = ['ngay_sinh', 'gioi_tinh', 'dia_chi', 'loai_da', 'ghi_chu_suc_khoe'];
export function createUserRepository(pool) {
  const find = async (column, value) => {
    const [rows] = await pool.execute(`SELECT * FROM \`user\` WHERE ${column} = ?`, [value]);
    return rows[0] ?? null;
  };
  return {
    findByEmail: email => find('email', email),
    findById: id => find('user_id', id),
    async create(data) {
      const [result] = await pool.execute("INSERT INTO `user` (email, password_hash, ho_ten, sdt, role, trang_thai) VALUES (?, ?, ?, ?, 'CUSTOMER', 1)", [data.email, data.password_hash, data.ho_ten, data.sdt ?? null]);
      return find('user_id', result.insertId);
    },
    async getProfile(id) {
      const [rows] = await pool.execute('SELECT hoso_id, ngay_sinh, gioi_tinh, dia_chi, loai_da, ghi_chu_suc_khoe, ngay_cap_nhat FROM hoso WHERE user_id = ?', [id]);
      return rows[0] ?? null;
    },
    async updateProfile(id, data) {
      return runInTransaction(pool, async connection => {
        const [users] = await connection.execute('SELECT user_id, trang_thai FROM `user` WHERE user_id = ? FOR UPDATE', [id]);
        if (!users[0] || users[0].trang_thai !== 1) return false;
        const keys = accountKeys.filter(key => Object.hasOwn(data, key));
        if (keys.length) await connection.execute(`UPDATE \`user\` SET ${keys.map(k => `\`${k}\` = ?`).join(', ')} WHERE user_id = ?`, [...keys.map(k => data[k]), id]);
        const fields = profileKeys.filter(key => Object.hasOwn(data, key));
        if (fields.length) {
          await connection.execute('INSERT INTO hoso (user_id) VALUES (?) ON DUPLICATE KEY UPDATE user_id = user_id', [id]);
          await connection.execute(`UPDATE hoso SET ${fields.map(k => `\`${k}\` = ?`).join(', ')} WHERE user_id = ?`, [...fields.map(k => data[k]), id]);
        }
        return true;
      });
    },
    async setReset(id, hash, minutes, expectedPasswordHash) {
      const [r] = await pool.execute('UPDATE `user` SET reset_token_hash = ?, reset_token_expires_at = DATE_ADD(NOW(), INTERVAL ? MINUTE) WHERE user_id = ? AND trang_thai = 1 AND password_hash = ?', [hash, minutes, id, expectedPasswordHash]);
      return r.affectedRows === 1;
    },
    async clearReset(id, hash) {
      await pool.execute('UPDATE `user` SET reset_token_hash = NULL, reset_token_expires_at = NULL WHERE user_id = ? AND reset_token_hash = ?', [id, hash]);
    },
    async consumeReset(hash, newHash) {
      const [r] = await pool.execute('UPDATE `user` SET password_hash = ?, reset_token_hash = NULL, reset_token_expires_at = NULL WHERE reset_token_hash = ? AND reset_token_expires_at > NOW() AND trang_thai = 1', [newHash, hash]);
      return r.affectedRows === 1;
    },
    async changePassword(id, oldHash, newHash) {
      const [r] = await pool.execute('UPDATE `user` SET password_hash = ?, reset_token_hash = NULL, reset_token_expires_at = NULL WHERE user_id = ? AND password_hash = ? AND trang_thai = 1', [newHash, id, oldHash]);
      return r.affectedRows === 1;
    },
  };
}
