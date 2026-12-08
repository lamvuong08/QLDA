/**
 * Tao muc ct_donhang (snapshot) tu dich vu, hoac tu goi neu khach mua goi.
 * Gia, ten, so buoi, thoi luong, thoi han duoc chot luc dat de sau nay doi gia khong lam lech don cu.
 *
 * Quy tac cua DB (ck_ctdh_kind):
 *  - Dich vu le: goi_id NULL, 1 buoi, khong co thoi han.
 *  - Goi:        goi_id co gia tri, tu 2 buoi tro len, co thoi han (ngay).
 */
export function buildOrderItem(dichvu, goi) {
  const base = {
    dichvu_id: dichvu.dichvu_id,
    thoi_luong: dichvu.thoi_luong,
  };

  if (!goi) {
    return {
      ...base,
      goi_id: null,
      ten_hang_muc: dichvu.ten_dich_vu,
      don_gia: dichvu.don_gia,
      tong_so_buoi: 1,
      thoi_han_ngay: null,
    };
  }

  return {
    ...base,
    goi_id: goi.goi_id,
    ten_hang_muc: goi.ten_goi,
    don_gia: goi.don_gia,
    tong_so_buoi: goi.so_buoi,
    thoi_han_ngay: goi.thoi_han_ngay,
  };
}
