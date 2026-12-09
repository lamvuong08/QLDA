/**
 * Truy cap bang thanhtoan. `db` la pool hoac connection dang trong transaction.
 * Bang chi luu giao dich da thu xong tai quay (CASH | TRANSFER), moi don toi da 1 giao dich.
 */

const PAYMENT_COLUMNS = `
  t.thanhtoan_id, t.ma_thanh_toan, t.so_tien, t.phuong_thuc, t.ngay_thanh_toan, t.ghi_chu,
  d.donhang_id, d.ma_don_hang, d.tong_tien, d.trang_thai,
  d.user_id AS khach_user_id, k.ho_ten AS khach_ho_ten, k.email AS khach_email, k.sdt AS khach_sdt,
  t.nhanvien_id, nv.ho_ten AS nhanvien_ho_ten`;

const PAYMENT_FROM = `
  FROM thanhtoan t
  JOIN donhang d ON d.donhang_id = t.donhang_id
  JOIN \`user\` k ON k.user_id = d.user_id
  JOIN \`user\` nv ON nv.user_id = t.nhanvien_id`;

/** filters: { userId, phuongThuc, nhanvienId, ma, tuNgay, denNgay } - loc theo ngay thu tien. */
function buildPaymentFilter({ userId, phuongThuc, nhanvienId, ma, tuNgay, denNgay }) {
  const conditions = [];
  const params = [];

  if (userId) {
    conditions.push('d.user_id = ?');
    params.push(userId);
  }
  if (phuongThuc) {
    conditions.push('t.phuong_thuc = ?');
    params.push(phuongThuc);
  }
  if (nhanvienId) {
    conditions.push('t.nhanvien_id = ?');
    params.push(nhanvienId);
  }
  if (ma) {
    // Ma thanh toan hoac ma don (ca hai deu UNIQUE)
    conditions.push('(t.ma_thanh_toan = ? OR d.ma_don_hang = ?)');
    params.push(ma, ma);
  }
  if (tuNgay) {
    conditions.push('t.ngay_thanh_toan >= ?');
    params.push(tuNgay);
  }
  if (denNgay) {
    // den_ngay tinh het ngay do
    conditions.push('t.ngay_thanh_toan < DATE_ADD(?, INTERVAL 1 DAY)');
    params.push(denNgay);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { where, params };
}

export const paymentsRepository = {
  async insert(db, payment) {
    await db.query(
      `INSERT INTO thanhtoan
         (donhang_id, ma_thanh_toan, so_tien, phuong_thuc, nhanvien_id, ngay_thanh_toan, ghi_chu)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        payment.donhangId,
        payment.maThanhToan,
        payment.soTien,
        payment.phuongThuc,
        payment.nhanvienId,
        payment.ngayThanhToan,
        payment.ghiChu,
      ],
    );
  },

  async findByOrderId(db, donhangId) {
    const [rows] = await db.query(
      `SELECT ma_thanh_toan, so_tien, phuong_thuc, nhanvien_id, ngay_thanh_toan, ghi_chu
         FROM thanhtoan
        WHERE donhang_id = ?`,
      [donhangId],
    );
    return rows[0] ?? null;
  },

  /** Mot giao dich kem don, khach va nhan vien thu tien (dung cho bien nhan). */
  async findById(db, thanhtoanId) {
    const [rows] = await db.query(
      `SELECT ${PAYMENT_COLUMNS} ${PAYMENT_FROM} WHERE t.thanhtoan_id = ?`,
      [thanhtoanId],
    );
    return rows[0] ?? null;
  },

  /** Moi nhat truoc. */
  async findPage(db, filters, { limit, offset }) {
    const { where, params } = buildPaymentFilter(filters);

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total
         FROM thanhtoan t
         JOIN donhang d ON d.donhang_id = t.donhang_id
       ${where}`,
      params,
    );
    const [payments] = await db.query(
      `SELECT ${PAYMENT_COLUMNS} ${PAYMENT_FROM} ${where}
        ORDER BY t.ngay_thanh_toan DESC, t.thanhtoan_id DESC
        LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return { payments, total };
  },

  /** Doi soat: so giao dich va tong tien theo phuong thuc, tren toan bo ket qua loc (khong phan trang). */
  async sumByMethod(db, filters) {
    const { where, params } = buildPaymentFilter(filters);
    const [rows] = await db.query(
      `SELECT t.phuong_thuc, COUNT(*) AS so_giao_dich, SUM(t.so_tien) AS tong_tien
         FROM thanhtoan t
         JOIN donhang d ON d.donhang_id = t.donhang_id
       ${where}
        GROUP BY t.phuong_thuc`,
      params,
    );
    return rows;
  },
};
