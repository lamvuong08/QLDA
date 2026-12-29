import { runInTransaction } from '../../config/database.js';

/**
 * QLDA-24: aggregates for the admin report. `from` is inclusive, `before` exclusive ('YYYY-MM-DD'),
 * compared with the raw DATETIME columns so the V3 date indexes stay usable.
 *
 * Every order belongs to exactly one day: its payment day once paid, otherwise its creation day. Revenue
 * and paid orders therefore always describe the same orders, and paid never exceeds the total.
 */
const isPackage = 'EXISTS (SELECT 1 FROM ct_donhang c WHERE c.donhang_id = d.donhang_id AND c.goi_id IS NOT NULL)';

export function createReportsRepository(pool) {
  return {
    /** All figures are read from one snapshot, so a payment recorded meanwhile cannot split them. */
    read(from, before, { topLimit }) {
      return runInTransaction(pool, async connection => {
        const rows = async (sql, values) => (await connection.execute(sql, values))[0];
        return {
          appointments: await rows(
            `SELECT DATE(l.ngay_gio_bat_dau) AS day, l.trang_thai AS status, COUNT(*) AS total
               FROM lichhen l WHERE l.ngay_gio_bat_dau >= ? AND l.ngay_gio_bat_dau < ?
              GROUP BY day, status`, [from, before]),
          paidOrders: await rows(
            `SELECT DATE(t.ngay_thanh_toan) AS day, ${isPackage} AS isPackage, COUNT(*) AS total, SUM(t.so_tien) AS amount
               FROM thanhtoan t JOIN donhang d ON d.donhang_id = t.donhang_id
              WHERE t.ngay_thanh_toan >= ? AND t.ngay_thanh_toan < ?
              GROUP BY day, isPackage`, [from, before]),
          unpaidOrders: await rows(
            `SELECT DATE(d.ngay_tao) AS day, ${isPackage} AS isPackage, d.trang_thai AS status, COUNT(*) AS total
               FROM donhang d
              WHERE d.ngay_tao >= ? AND d.ngay_tao < ?
                AND NOT EXISTS (SELECT 1 FROM thanhtoan t WHERE t.donhang_id = d.donhang_id)
              GROUP BY day, isPackage, status`, [from, before]),
          // Current catalog names, so a renamed service stays one row. Usage = visits completed in the period.
          topServices: await rows(
            `SELECT r.dichvu_id AS serviceId, r.goi_id AS packageId, COALESCE(g.ten_goi, s.ten_dich_vu) AS name,
                    r.orderCount, r.revenue,
                    (SELECT COUNT(*) FROM lichhen l JOIN ct_donhang x ON x.ctdh_id = l.ctdh_id
                      WHERE x.dichvu_id = r.dichvu_id AND x.goi_id <=> r.goi_id AND l.trang_thai = 'COMPLETED'
                        AND l.ngay_gio_bat_dau >= ? AND l.ngay_gio_bat_dau < ?) AS usageCount
               FROM (SELECT c.dichvu_id, c.goi_id, COUNT(DISTINCT t.donhang_id) AS orderCount, SUM(c.don_gia) AS revenue
                       FROM thanhtoan t JOIN ct_donhang c ON c.donhang_id = t.donhang_id
                      WHERE t.ngay_thanh_toan >= ? AND t.ngay_thanh_toan < ?
                      GROUP BY c.dichvu_id, c.goi_id) r
               JOIN dichvu s ON s.dichvu_id = r.dichvu_id
               LEFT JOIN goilieutrinh g ON g.goi_id = r.goi_id
              ORDER BY r.revenue DESC, r.orderCount DESC, r.dichvu_id, r.goi_id
              LIMIT ?`, [from, before, from, before, String(topLimit)]),
        };
      });
    },
  };
}
