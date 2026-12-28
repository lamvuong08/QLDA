/**
 * QLDA-24: daily aggregates for the admin report. `from` is inclusive, `before` exclusive ('YYYY-MM-DD'),
 * compared with the raw DATETIME columns so the V3 date indexes stay usable.
 */
const hasPackage = 'EXISTS (SELECT 1 FROM ct_donhang c WHERE c.donhang_id = d.donhang_id AND c.goi_id IS NOT NULL)';

export function createReportsRepository(pool) {
  const rows = async (sql, values) => (await pool.execute(sql, values))[0];
  return {
    /** By appointment date, every appointment (single service or package session). */
    appointmentsByDay: (from, before) => rows(
      `SELECT DATE(l.ngay_gio_bat_dau) AS day, l.trang_thai AS status, COUNT(*) AS total
         FROM lichhen l WHERE l.ngay_gio_bat_dau >= ? AND l.ngay_gio_bat_dau < ?
        GROUP BY day, status`, [from, before]),
    /** By order creation date, with the order's current status. */
    packageOrdersByDay: (from, before) => rows(
      `SELECT DATE(d.ngay_tao) AS day, d.trang_thai AS status, COUNT(*) AS total
         FROM donhang d WHERE d.ngay_tao >= ? AND d.ngay_tao < ? AND ${hasPackage}
        GROUP BY day, status`, [from, before]),
    /** By payment date: money actually recorded at the counter for package orders. */
    packageRevenueByDay: (from, before) => rows(
      `SELECT DATE(t.ngay_thanh_toan) AS day, COUNT(*) AS payments, SUM(t.so_tien) AS amount
         FROM thanhtoan t JOIN donhang d ON d.donhang_id = t.donhang_id
        WHERE t.ngay_thanh_toan >= ? AND t.ngay_thanh_toan < ? AND ${hasPackage}
        GROUP BY day`, [from, before]),
  };
}
