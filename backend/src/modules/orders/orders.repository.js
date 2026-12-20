import { ORDER_STATUS } from './orders.constants.js';

/**
 * Truy cap cac bang donhang / ct_donhang (va bang lien quan khi huy don).
 * `db` la pool (doc) hoac connection dang trong transaction (ghi).
 */

const ORDER_COLUMNS = `
  d.donhang_id, d.ma_don_hang, d.user_id, d.tong_tien, d.trang_thai,
  d.ngay_tao, d.ngay_xac_nhan, d.ly_do_huy, d.ghi_chu,
  u.ho_ten AS khach_ho_ten, u.email AS khach_email, u.sdt AS khach_sdt`;

const ORDER_FROM = 'FROM donhang d JOIN `user` u ON u.user_id = d.user_id';

function buildOrderFilter({ userId, trangThai, tuNgay, denNgay }) {
  const conditions = [];
  const params = [];

  if (userId) {
    conditions.push('d.user_id = ?');
    params.push(userId);
  }
  if (trangThai) {
    conditions.push('d.trang_thai = ?');
    params.push(trangThai);
  }
  if (tuNgay) {
    conditions.push('d.ngay_tao >= ?');
    params.push(tuNgay);
  }
  if (denNgay) {
    // den_ngay tinh het ngay do
    conditions.push('d.ngay_tao < DATE_ADD(?, INTERVAL 1 DAY)');
    params.push(denNgay);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { where, params };
}

export const ordersRepository = {
  // ---------- Tao don ----------

  /** Dich vu dang ban (dich vu va danh muc deu dang hien). */
  async findActiveService(db, dichvuId) {
    const [rows] = await db.query(
      `SELECT d.dichvu_id, d.ten_dich_vu, d.don_gia, d.thoi_luong
         FROM dichvu d
         JOIN danhmuc dm ON dm.danhmuc_id = d.danhmuc_id
        WHERE d.dichvu_id = ? AND d.trang_thai = 1 AND dm.trang_thai = 1`,
      [dichvuId],
    );
    return rows[0] ?? null;
  },

  /** Goi dang ban va dung thuoc dich vu da chon. */
  async findActivePackage(db, goiId, dichvuId) {
    const [rows] = await db.query(
      `SELECT goi_id, ten_goi, so_buoi, don_gia, thoi_han_ngay
         FROM goilieutrinh
        WHERE goi_id = ? AND dichvu_id = ? AND trang_thai = 1`,
      [goiId, dichvuId],
    );
    return rows[0] ?? null;
  },

  async lockActiveCustomer(db, customerId) {
    const [rows] = await db.execute(
      "SELECT user_id FROM `user` WHERE user_id = ? AND role = 'CUSTOMER' AND trang_thai = 1 FOR SHARE",
      [customerId],
    );
    return rows[0] ?? null;
  },

  async lockSellablePackage(db, packageId) {
    const [rows] = await db.execute(
      `SELECT p.goi_id, p.dichvu_id, p.ten_goi, p.so_buoi, p.don_gia, p.thoi_han_ngay, s.thoi_luong
         FROM goilieutrinh p
         JOIN dichvu s ON s.dichvu_id = p.dichvu_id
         JOIN danhmuc c ON c.danhmuc_id = s.danhmuc_id
        WHERE p.goi_id = ? AND p.trang_thai = 1 AND s.trang_thai = 1 AND c.trang_thai = 1
        FOR SHARE`,
      [packageId],
    );
    return rows[0] ?? null;
  },

  async insertOrder(db, { maDonHang, userId, tongTien, ghiChu }) {
    const [result] = await db.query(
      `INSERT INTO donhang (ma_don_hang, user_id, tong_tien, ghi_chu) VALUES (?, ?, ?, ?)`,
      [maDonHang, userId, tongTien, ghiChu],
    );
    return result.insertId;
  },

  async insertOrderItem(db, donhangId, item) {
    await db.query(
      `INSERT INTO ct_donhang
         (donhang_id, dichvu_id, goi_id, ten_hang_muc, don_gia, tong_so_buoi, thoi_luong, thoi_han_ngay)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        donhangId,
        item.dichvu_id,
        item.goi_id,
        item.ten_hang_muc,
        item.don_gia,
        item.tong_so_buoi,
        item.thoi_luong,
        item.thoi_han_ngay,
      ],
    );
  },

  // ---------- Xem don ----------

  async findById(db, donhangId) {
    const [rows] = await db.query(`SELECT ${ORDER_COLUMNS} ${ORDER_FROM} WHERE d.donhang_id = ?`, [
      donhangId,
    ]);
    return rows[0] ?? null;
  },

  /** Moi nhat truoc. filters: { userId, trangThai, tuNgay, denNgay }. */
  async findPage(db, filters, { limit, offset }) {
    const { where, params } = buildOrderFilter(filters);

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM donhang d ${where}`,
      params,
    );
    const [orders] = await db.query(
      `SELECT ${ORDER_COLUMNS} ${ORDER_FROM} ${where}
        ORDER BY d.ngay_tao DESC, d.donhang_id DESC
        LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return { orders, total };
  },

  async findItemsByOrderIds(db, donhangIds) {
    if (donhangIds.length === 0) return [];
    const [items] = await db.query(
      `SELECT ctdh_id, donhang_id, dichvu_id, goi_id, ten_hang_muc, don_gia, tong_so_buoi,
              thoi_luong, thoi_han_ngay, ngay_kich_hoat, ngay_het_han
         FROM ct_donhang
        WHERE donhang_id IN (?)
        ORDER BY ctdh_id`,
      [donhangIds],
    );
    return items;
  },

  // ---------- Doi trang thai (goi trong transaction) ----------

  /** Khoa dong don de hai thao tac dong thoi (huy / xac nhan) khong de len nhau. */
  async lockById(db, donhangId) {
    const [rows] = await db.query(
      `SELECT donhang_id, user_id, tong_tien, trang_thai
         FROM donhang
        WHERE donhang_id = ?
          FOR UPDATE`,
      [donhangId],
    );
    return rows[0] ?? null;
  },

  async markConfirmed(db, donhangId, confirmedAt) {
    await db.query(`UPDATE donhang SET trang_thai = ?, ngay_xac_nhan = ? WHERE donhang_id = ?`, [
      ORDER_STATUS.CONFIRMED,
      confirmedAt,
      donhangId,
    ]);
  },

  async markCancelled(db, donhangId, reason) {
    await db.query(`UPDATE donhang SET trang_thai = ?, ly_do_huy = ? WHERE donhang_id = ?`, [
      ORDER_STATUS.CANCELLED,
      reason,
      donhangId,
    ]);
  },

  /** Goi lieu trinh bat dau co han su dung tu luc don duoc thanh toan. */
  async activatePackages(db, donhangId, activatedAt) {
    await db.query(
      `UPDATE ct_donhang
          SET ngay_kich_hoat = ?,
              ngay_het_han = DATE_ADD(?, INTERVAL thoi_han_ngay DAY)
        WHERE donhang_id = ? AND goi_id IS NOT NULL`,
      [activatedAt, activatedAt, donhangId],
    );
  },

  // ---------- Don huy keo theo lich hen / nhac lich cua don ----------

  async cancelPendingReminders(db, donhangId) {
    await db.query(
      `UPDATE nhaclich n
         JOIN lichhen l ON l.lichhen_id = n.lichhen_id
         JOIN ct_donhang c ON c.ctdh_id = l.ctdh_id
          SET n.trang_thai = 'CANCELLED'
        WHERE c.donhang_id = ? AND n.trang_thai = 'PENDING'`,
      [donhangId],
    );
  },

  async cancelBookedAppointments(db, donhangId, cancelledAt, reason) {
    await db.query(
      `UPDATE lichhen l
         JOIN ct_donhang c ON c.ctdh_id = l.ctdh_id
          SET l.trang_thai = 'CANCELLED', l.ngay_huy = ?, l.ly_do_huy = ?
        WHERE c.donhang_id = ? AND l.trang_thai = 'BOOKED'`,
      [cancelledAt, reason, donhangId],
    );
  },
};
