/**
 * QLDA-51: noi dung email xac nhan don mua goi sau khi nhan vien ghi nhan thanh toan tai quay.
 * Chi dung du lieu da luu (gia, so buoi, han dung la ban chup trong ct_donhang); van ban thuan, khong HTML.
 */
const money = value => `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(Number(value))} đ`;
const methods = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản tại quầy' };

// Cot DATETIME doc ra dang chuoi 'YYYY-MM-DD HH:mm:ss' (dateStrings) hoac Date: hien thi dd/mm/yyyy HH:mm.
export function displayDateTime(value) {
  if (!value) return '';
  const text = value instanceof Date
    ? new Date(value.getTime() + 7 * 3600_000).toISOString().replace('T', ' ')
    : String(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(text);
  return match ? `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}` : text;
}

/** Chi don co goi lieu trinh, da CONFIRMED va co email khach moi gui xac nhan mua goi. */
export function needsPackageConfirmation(order) {
  return order?.trang_thai === 'CONFIRMED' && Boolean(order.khach_hang?.email)
    && order.chi_tiet?.some(item => item.goi_id !== null && item.goi_id !== undefined);
}

export function packageConfirmationEmail(order) {
  const packages = order.chi_tiet.filter(item => item.goi_id !== null && item.goi_id !== undefined);
  const lines = [
    `Xin chào ${order.khach_hang.ho_ten},`,
    '',
    'An Mộc Spa xác nhận đã nhận đủ thanh toán cho đơn mua gói liệu trình của bạn.',
    '',
    `Mã đơn: ${order.ma_don_hang}`,
    ...packages.flatMap(item => [
      `Gói: ${item.ten_hang_muc}`,
      `Số buổi: ${item.tong_so_buoi} buổi × ${item.thoi_luong} phút`,
      ...(item.ngay_het_han ? [`Thời hạn sử dụng: từ ${displayDateTime(item.ngay_kich_hoat)} đến ${displayDateTime(item.ngay_het_han)}`] : []),
    ]),
    `Tổng thanh toán: ${money(order.tong_tien)}`,
    ...(order.thanh_toan ? [
      `Phương thức: ${methods[order.thanh_toan.phuong_thuc] ?? order.thanh_toan.phuong_thuc}`,
      `Mã thanh toán: ${order.thanh_toan.ma_thanh_toan}`,
      `Thời gian thanh toán: ${displayDateTime(order.thanh_toan.ngay_thanh_toan)}`,
    ] : []),
    '',
    'Bạn có thể đặt lịch cho từng buổi và theo dõi số buổi còn lại trong tài khoản của mình.',
    'Nếu thông tin chưa đúng, vui lòng liên hệ quầy lễ tân An Mộc Spa.',
  ];
  return { to: order.khach_hang.email, subject: `An Mộc Spa - Xác nhận mua gói ${order.ma_don_hang}`, text: lines.join('\n') };
}
