import { AppError } from '../../utils/AppError.js';
import { toApi } from './appointment-time.js';

const select = `SELECT l.lichhen_id AS id, l.ma_lich_hen AS code, l.trang_thai AS status,
  l.nhanvien_id AS staffId, s.ho_ten AS staffName, k.ho_ten AS customerName,
  l.ngay_gio_bat_dau AS startAt, l.ngay_gio_ket_thuc AS endAt,
  c.ctdh_id AS lineId, c.goi_id AS packageId, c.dichvu_id AS serviceId, c.ten_hang_muc AS itemName,
  o.donhang_id AS orderId, o.ma_don_hang AS orderCode, o.trang_thai AS orderStatus,
  IF(p.thanhtoan_id IS NULL,'UNPAID','PAID') AS paymentStatus`;
const joins = ` FROM lichhen l JOIN ct_donhang c ON c.ctdh_id=l.ctdh_id
  JOIN donhang o ON o.donhang_id=c.donhang_id
  JOIN user s ON s.user_id=l.nhanvien_id JOIN user k ON k.user_id=o.user_id
  LEFT JOIN thanhtoan p ON p.donhang_id=o.donhang_id`;

function present(row) {
  return { ...row, startAt: toApi(row.startAt), endAt: toApi(row.endAt) };
}

export function createStaffAppointments(pool) {
  function scope(actor) {
    return actor.role === 'ADMIN' ? { sql: '', args: [] } : { sql: ' AND l.nhanvien_id=?', args: [actor.id] };
  }
  return {
    async list(actor, { from, to, status, orderId, page, limit }) {
      const filter = scope(actor);
      let sql = select + joins + ' WHERE l.ngay_gio_bat_dau>=? AND l.ngay_gio_bat_dau<DATE_ADD(?,INTERVAL 1 DAY)' + filter.sql;
      const args = [from, to, ...filter.args];
      if (status) { sql += ' AND l.trang_thai=?'; args.push(status); }
      if (orderId) { sql += ' AND o.donhang_id=?'; args.push(orderId); }
      const [rows] = await pool.query(sql + ' ORDER BY l.ngay_gio_bat_dau,l.lichhen_id LIMIT ? OFFSET ?',
        [...args, limit, (page - 1) * limit]);
      return rows.map(present);
    },
    async detail(actor, id) {
      const filter = scope(actor);
      const [[row]] = await pool.execute(select + `, l.ghi_chu AS note, l.ly_do_huy AS cancellationReason,
        l.nguoi_xac_nhan_id AS completedBy, c.tong_so_buoi AS totalSessions` +
        joins + ' WHERE l.lichhen_id=?' + filter.sql, [id, ...filter.args]);
      if (!row) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lịch hẹn');
      return present(row);
    },
  };
}
