const occupied = "('BOOKED','CHECKED_IN','IN_SERVICE','COMPLETED')";
const projection = `
  SELECT l.lichhen_id AS id, l.ma_lich_hen AS code, l.nhanvien_id AS staffId, l.trang_thai AS status,
    l.ngay_gio_bat_dau AS startAt, l.ngay_gio_ket_thuc AS endAt,
    c.ctdh_id AS lineId, c.dichvu_id AS serviceId, c.ten_hang_muc AS serviceName,
    c.thoi_luong AS durationMinutes, c.don_gia AS price, c.goi_id AS packageId,
    o.donhang_id AS orderId, o.ma_don_hang AS orderCode, o.trang_thai AS orderStatus,
    o.user_id AS customerId, s.ho_ten AS staffName, l.ly_do_huy AS cancellationReason,
    ((SELECT COUNT(*) FROM ct_donhang cl WHERE cl.donhang_id=o.donhang_id)=1
      AND (SELECT COUNT(*) FROM lichhen la WHERE la.ctdh_id=c.ctdh_id)=1) AS singleItem,
    EXISTS (SELECT 1 FROM thanhtoan p WHERE p.donhang_id=o.donhang_id) AS hasPayment
  FROM lichhen l
  JOIN ct_donhang c ON c.ctdh_id=l.ctdh_id
  JOIN donhang o ON o.donhang_id=c.donhang_id
  JOIN \`user\` s ON s.user_id=l.nhanvien_id`;

export function createAppointmentsRepository(db) {
  async function rows(sql, params) {
    return (await db.execute(sql, params))[0];
  }
  async function one(sql, params) {
    return (await rows(sql, params))[0] ?? null;
  }
  return {
    service(id, lock = false) {
      return one(`
        SELECT s.dichvu_id AS id, s.ten_dich_vu AS name, s.don_gia AS price, s.thoi_luong AS durationMinutes
        FROM dichvu s JOIN danhmuc c ON c.danhmuc_id=s.danhmuc_id
        WHERE s.dichvu_id=? AND s.trang_thai=1 AND c.trang_thai=1
      ` + (lock ? ' FOR SHARE' : ''), [id]);
    },
    shifts(date) {
      return rows(`
        SELECT h.nhanvien_id AS staffId, h.gio_bat_dau AS starts, h.gio_ket_thuc AS ends
        FROM lichlamviec h JOIN \`user\` u ON u.user_id=h.nhanvien_id
        WHERE h.ngay=? AND h.trang_thai=1 AND u.role='STAFF' AND u.trang_thai=1
        ORDER BY h.nhanvien_id, h.gio_bat_dau
      `, [date]);
    },
    dayAppointments(start, end) {
      return rows(`
        SELECT nhanvien_id AS staffId, ngay_gio_bat_dau AS starts, ngay_gio_ket_thuc AS ends
        FROM lichhen WHERE ngay_gio_bat_dau<? AND ngay_gio_ket_thuc>? AND trang_thai IN ${occupied}
      `, [end, start]);
    },
    lockUser(id) {
      return one('SELECT role, trang_thai AS active, email FROM `user` WHERE user_id=? FOR UPDATE', [id]);
    },
    lockMatchingShift(staffId, date, start, end) {
      return one(`
        SELECT lichlamviec_id FROM lichlamviec
        WHERE nhanvien_id=? AND ngay=? AND trang_thai=1 AND gio_bat_dau<=? AND gio_ket_thuc>=?
        LIMIT 1 FOR SHARE
      `, [staffId, date, start, end]);
    },
    lockStaffOverlap(staffId, start, end) {
      return one(`
        SELECT lichhen_id FROM lichhen
        WHERE nhanvien_id=? AND ngay_gio_bat_dau<? AND ngay_gio_ket_thuc>? AND trang_thai IN ${occupied}
        LIMIT 1 FOR UPDATE
      `, [staffId, end, start]);
    },
    lockCustomerOverlap(customerId, start, end) {
      return one(`
        SELECT l.lichhen_id FROM donhang o JOIN ct_donhang c ON c.donhang_id=o.donhang_id
        JOIN lichhen l ON l.ctdh_id=c.ctdh_id
        WHERE o.user_id=? AND l.ngay_gio_bat_dau<? AND l.ngay_gio_ket_thuc>? AND l.trang_thai IN ${occupied}
        LIMIT 1 FOR UPDATE OF l
      `, [customerId, end, start]);
    },
    byOrderCode(code, customerId) {
      return one(projection + ' WHERE o.ma_don_hang=? AND o.user_id=? AND c.goi_id IS NULL', [code, customerId]);
    },
    byId(id, customerId) {
      return one(projection + ' WHERE l.lichhen_id=? AND o.user_id=?', [id, customerId]);
    },
    list(customerId, limit, offset) {
      return rows(projection + `
        WHERE o.user_id=? ORDER BY l.ngay_gio_bat_dau DESC, l.lichhen_id DESC
        LIMIT ? OFFSET ?
      `, [customerId, String(limit), String(offset)]);
    },
    lockOrder(id) {
      return one('SELECT trang_thai AS status FROM donhang WHERE donhang_id=? FOR UPDATE', [id]);
    },
    lockPayment(orderId) {
      return one('SELECT thanhtoan_id FROM thanhtoan WHERE donhang_id=? FOR UPDATE', [orderId]);
    },
    lockAppointment(id) {
      return one('SELECT trang_thai AS status FROM lichhen WHERE lichhen_id=? FOR UPDATE', [id]);
    },
    async create({ orderCode, appointmentCode, customerId, staffId, service, start, end }) {
      const order = await rows("INSERT INTO donhang (ma_don_hang,user_id,tong_tien,trang_thai) VALUES (?,?,?,'PENDING')",
        [orderCode, customerId, service.price]);
      const line = await rows(`
        INSERT INTO ct_donhang (donhang_id,dichvu_id,ten_hang_muc,don_gia,tong_so_buoi,thoi_luong)
        VALUES (?,?,?,?,1,?)
      `, [order.insertId, service.id, service.name, service.price, service.durationMinutes]);
      const appointment = await rows(`
        INSERT INTO lichhen (ma_lich_hen,ctdh_id,nhanvien_id,ngay_gio_bat_dau,ngay_gio_ket_thuc,trang_thai)
        VALUES (?,?,?,?,?,'BOOKED')
      `, [appointmentCode, line.insertId, staffId, start, end]);
      return appointment.insertId;
    },
    async queueEmail(appointmentId, email, kind, scheduledAt) {
      await rows(`
        INSERT INTO nhaclich (lichhen_id,kenh_gui,nguoi_nhan,noi_dung,thoi_gian_du_kien,trang_thai)
        VALUES (?,'EMAIL',?,?,?,'PENDING')
      `, [appointmentId, email, JSON.stringify({ kind }), scheduledAt]);
    },
    async cancel(id, orderId, when, reason) {
      await rows("UPDATE lichhen SET trang_thai='CANCELLED', ngay_huy=?, ly_do_huy=? WHERE lichhen_id=?", [when, reason, id]);
      await rows("UPDATE donhang SET trang_thai='CANCELLED', ly_do_huy=? WHERE donhang_id=?", [reason, orderId]);
      await rows("UPDATE nhaclich SET trang_thai='CANCELLED' WHERE lichhen_id=? AND trang_thai='PENDING'", [id]);
    },
  };
}
