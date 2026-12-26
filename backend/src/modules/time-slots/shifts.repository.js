import { runInTransaction } from '../../config/database.js';

const columns = `h.lichlamviec_id AS id, h.nhanvien_id AS staffId, u.ho_ten AS staffName, h.ngay AS date,
  h.gio_bat_dau AS starts, h.gio_ket_thuc AS ends, h.trang_thai AS active`;
const from = 'FROM lichlamviec h JOIN `user` u ON u.user_id=h.nhanvien_id';
const marks = values => values.map(() => '?').join(',');

function queries(db) {
  const rows = async (sql, params = []) => (await db.execute(sql, params))[0];
  return {
    list: ({ from: first, to, staff_id: staffId }) => rows(
      `SELECT ${columns} ${from} WHERE h.ngay BETWEEN ? AND ?${staffId ? ' AND h.nhanvien_id=?' : ''}
       ORDER BY h.ngay, h.gio_bat_dau, u.ho_ten, h.lichlamviec_id`,
      staffId ? [first, to, staffId] : [first, to]),
    activeStaff: () => rows("SELECT user_id AS id, ho_ten AS name FROM `user` WHERE role='STAFF' AND trang_thai=1 ORDER BY ho_ten, user_id"),
    byId: async id => (await rows(`SELECT ${columns} ${from} WHERE h.lichlamviec_id=?`, [id]))[0] ?? null,
    // Booking (QLDA-30) also locks the staff row before reading shifts, so shift edits and bookings serialize.
    lockStaff: ids => rows(
      `SELECT user_id AS id, role, trang_thai AS active FROM \`user\` WHERE user_id IN (${marks(ids)}) ORDER BY user_id FOR UPDATE`, ids),
    staffShifts: (staffIds, first, to) => rows(
      `SELECT ${columns} ${from} WHERE h.nhanvien_id IN (${marks(staffIds)}) AND h.ngay BETWEEN ? AND ?`, [...staffIds, first, to]),
    openAppointments: (staffId, date) => rows(
      `SELECT ngay_gio_bat_dau AS starts, ngay_gio_ket_thuc AS ends FROM lichhen
       WHERE nhanvien_id=? AND ngay_gio_bat_dau>=? AND ngay_gio_bat_dau<? + INTERVAL 1 DAY
         AND trang_thai IN ('BOOKED','CHECKED_IN','IN_SERVICE')`, [staffId, date, date]),
    // Every appointment that occupies these staff in these days, with what an admin needs to recognise it.
    staffAppointments: (staffIds, first, to = first) => rows(
      `SELECT l.lichhen_id AS id, l.ma_lich_hen AS code, l.nhanvien_id AS staffId, l.trang_thai AS status,
         l.ngay_gio_bat_dau AS starts, l.ngay_gio_ket_thuc AS ends, c.ten_hang_muc AS serviceName, k.ho_ten AS customerName
       FROM lichhen l JOIN ct_donhang c ON c.ctdh_id=l.ctdh_id
       JOIN donhang o ON o.donhang_id=c.donhang_id JOIN \`user\` k ON k.user_id=o.user_id
       WHERE l.nhanvien_id IN (${marks(staffIds)}) AND l.ngay_gio_bat_dau>=? AND l.ngay_gio_bat_dau<? + INTERVAL 1 DAY
         AND l.trang_thai IN ('BOOKED','CHECKED_IN','IN_SERVICE','COMPLETED')
       ORDER BY l.ngay_gio_bat_dau, l.lichhen_id`, [...staffIds, first, to]),
    moveAppointment: async (id, fromStaff, toStaff) => (await rows(
      "UPDATE lichhen SET nhanvien_id=? WHERE lichhen_id=? AND nhanvien_id=? AND trang_thai='BOOKED'", [toStaff, id, fromStaff])).affectedRows === 1,
    insert: ({ staffId, date, starts, ends }) => rows(
      'INSERT INTO lichlamviec (nhanvien_id,ngay,gio_bat_dau,gio_ket_thuc) VALUES (?,?,?,?)', [staffId, date, starts, ends]),
    update: (id, { starts, ends, active }) => rows(
      'UPDATE lichlamviec SET gio_bat_dau=?, gio_ket_thuc=?, trang_thai=? WHERE lichlamviec_id=?', [starts, ends, active ? 1 : 0, id]),
  };
}

export function createShiftsRepository(pool) {
  return {
    ...queries(pool),
    transact: work => runInTransaction(pool, connection => work(queries(connection)), { readCommitted: true }),
  };
}
