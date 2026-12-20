import { JOB_STATUS } from './reminders.constants.js';

/**
 * QLDA-31: access to the `nhaclich` job queue. `db` is the pool (reads) or a transaction connection.
 * Lock protocol: the worker locks ONLY the nhaclich row (FOR UPDATE ... SKIP LOCKED) and reads the
 * appointment without locks, so it can never deadlock with QLDA-30 booking/cancel transactions.
 */
export function createRemindersRepository() {
  return {
    async findDueIds(db, nowSql, limit) {
      const [rows] = await db.execute(
        `SELECT nhaclich_id FROM nhaclich WHERE trang_thai = 'PENDING' AND thoi_gian_du_kien <= ?
          ORDER BY thoi_gian_du_kien, nhaclich_id LIMIT ?`, [nowSql, String(limit)]);
      return rows.map(row => row.nhaclich_id);
    },
    /** Claims one still-PENDING job; returns null when it was taken or finished by someone else. */
    async claim(db, id) {
      const [jobs] = await db.execute(
        `SELECT nhaclich_id, lichhen_id, kenh_gui, nguoi_nhan, noi_dung, so_lan_thu FROM nhaclich
          WHERE nhaclich_id = ? AND trang_thai = 'PENDING' FOR UPDATE SKIP LOCKED`, [id]);
      if (!jobs[0]) return null;
      const [appointments] = await db.execute(
        `SELECT l.ma_lich_hen, l.trang_thai, l.ngay_gio_bat_dau, l.ngay_gio_ket_thuc, c.ten_hang_muc,
                kh.ho_ten AS khach_ho_ten, nv.ho_ten AS nhanvien_ho_ten
           FROM lichhen l
           JOIN ct_donhang c ON c.ctdh_id = l.ctdh_id
           JOIN donhang d ON d.donhang_id = c.donhang_id
           JOIN \`user\` kh ON kh.user_id = d.user_id
           JOIN \`user\` nv ON nv.user_id = l.nhanvien_id
          WHERE l.lichhen_id = ?`, [jobs[0].lichhen_id]);
      return { ...jobs[0], appointment: appointments[0] ?? null };
    },
    async markSent(db, id, sentAtSql) {
      await db.execute("UPDATE nhaclich SET trang_thai = ?, thoi_gian_gui = ?, so_lan_thu = so_lan_thu + 1, loi_gui = NULL WHERE nhaclich_id = ?",
        [JOB_STATUS.SENT, sentAtSql, id]);
    },
    /** Failed attempt: stays PENDING for a retry, or becomes FAILED when out of attempts. */
    async markAttemptFailed(db, id, finalFailure, error) {
      await db.execute('UPDATE nhaclich SET trang_thai = ?, so_lan_thu = so_lan_thu + 1, loi_gui = ? WHERE nhaclich_id = ?',
        [finalFailure ? JOB_STATUS.FAILED : JOB_STATUS.PENDING, error, id]);
    },
    async markCancelled(db, id, reason) {
      await db.execute('UPDATE nhaclich SET trang_thai = ?, loi_gui = ? WHERE nhaclich_id = ?', [JOB_STATUS.CANCELLED, reason, id]);
    },
  };
}
