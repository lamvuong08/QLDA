/** Truy cap bang thanhtoan. `db` la pool hoac connection dang trong transaction. */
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
};
