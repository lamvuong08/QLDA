import { PAYMENT_METHODS } from '../orders/orders.constants.js';

/** Ghep dong thanhtoan + donhang + user thanh JSON tra ve client. */
export function toPaymentView(row, items) {
  return {
    thanhtoan_id: row.thanhtoan_id,
    ma_thanh_toan: row.ma_thanh_toan,
    so_tien: row.so_tien,
    phuong_thuc: row.phuong_thuc,
    ngay_thanh_toan: row.ngay_thanh_toan,
    ghi_chu: row.ghi_chu,
    don_hang: {
      donhang_id: row.donhang_id,
      ma_don_hang: row.ma_don_hang,
      tong_tien: row.tong_tien,
      trang_thai: row.trang_thai,
    },
    khach_hang: {
      user_id: row.khach_user_id,
      ho_ten: row.khach_ho_ten,
      email: row.khach_email,
      sdt: row.khach_sdt,
    },
    nhan_vien_thu: {
      user_id: row.nhanvien_id,
      ho_ten: row.nhanvien_ho_ten,
    },
    ...(items !== undefined && { chi_tiet: items }),
  };
}

/** Tong hop doi soat; phuong thuc chua co giao dich van tra ve 0 de FE hien du cot. */
export function toSummary(rows) {
  const theoPhuongThuc = Object.fromEntries(
    PAYMENT_METHODS.map((method) => [method, { so_giao_dich: 0, tong_tien: 0 }]),
  );
  let soGiaoDich = 0;
  let tongTien = 0;

  for (const row of rows) {
    const count = Number(row.so_giao_dich);
    const amount = Number(row.tong_tien);
    theoPhuongThuc[row.phuong_thuc] = { so_giao_dich: count, tong_tien: amount };
    soGiaoDich += count;
    tongTien += amount;
  }

  return { so_giao_dich: soGiaoDich, tong_tien: tongTien, theo_phuong_thuc: theoPhuongThuc };
}
