/**
 * QLDA-33: knowledge for RAG — approved FAQ (faq.trang_thai = 1) and the on-sale catalog
 * (same visibility rules as the public catalog: hidden service/category/package never reach the prompt).
 * Cached briefly: FAQ/catalog edits appear within `ttlMs`.
 */
export function createChatRepository(pool, { ttlMs = 60_000, clock = Date.now } = {}) {
  let cache = null;
  async function load() {
    const [[faqs], [services], [packages]] = await Promise.all([
      pool.query('SELECT faq_id, cau_hoi, cau_tra_loi, chu_de, tu_khoa FROM faq WHERE trang_thai = 1 ORDER BY faq_id'),
      pool.query(`SELECT s.dichvu_id, s.ten_dich_vu, s.mo_ta_ngan, s.don_gia, s.thoi_luong, c.ten_danh_muc
        FROM dichvu s JOIN danhmuc c ON c.danhmuc_id = s.danhmuc_id
        WHERE s.trang_thai = 1 AND c.trang_thai = 1 ORDER BY s.dichvu_id`),
      pool.query(`SELECT p.goi_id, p.ten_goi, p.mo_ta, p.so_buoi, p.don_gia, p.thoi_han_ngay, s.dichvu_id, s.ten_dich_vu
        FROM goilieutrinh p JOIN dichvu s ON s.dichvu_id = p.dichvu_id JOIN danhmuc c ON c.danhmuc_id = s.danhmuc_id
        WHERE p.trang_thai = 1 AND s.trang_thai = 1 AND c.trang_thai = 1 ORDER BY p.goi_id`),
    ]);
    return { faqs, services, packages };
  }
  return {
    async knowledge() {
      if (!cache || clock() - cache.at > ttlMs) cache = { at: clock(), data: await load() };
      return cache.data;
    },
    clear() { cache = null; },
  };
}
