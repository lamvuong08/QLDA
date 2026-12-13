import { localBookingAccounts, secondLocalCustomer } from './seed-test-accounts.js';

export async function seedLocalBookingDemo(connection) {
  const emails = localBookingAccounts.map(account => account.email);
  const placeholders = emails.map(() => '?').join(', ');
  const [fixtures] = await connection.execute(
    'SELECT user_id, email, role, trang_thai FROM `user` WHERE email IN (' + placeholders + ')', emails,
  );
  const byEmail = new Map(fixtures.map(account => [account.email.toLowerCase(), account]));
  for (const { email, role } of localBookingAccounts) {
    const account = byEmail.get(email);
    if (account?.role !== role || account.trang_thai !== 1) {
      throw new Error('Tài khoản mẫu ' + email + ' đang bị khóa hoặc sai vai trò.');
    }
  }
  const staff = byEmail.get(localBookingAccounts.find(account => account.role === 'STAFF').email);
  const [[{ date }]] = await connection.query(
    "SELECT DATE_FORMAT(DATE(UTC_TIMESTAMP()+INTERVAL 7 HOUR)+INTERVAL 1 DAY, '%Y-%m-%d') AS date",
  );
  const [shifts] = await connection.execute(
    'SELECT gio_bat_dau, gio_ket_thuc, trang_thai FROM lichlamviec WHERE nhanvien_id=? AND ngay=? FOR UPDATE',
    [staff.user_id, date],
  );
  if (!shifts.length) {
    await connection.execute(
      "INSERT INTO lichlamviec(nhanvien_id,ngay,gio_bat_dau,gio_ket_thuc) VALUES (?,?,'09:00:00','12:00:00')",
      [staff.user_id, date],
    );
    shifts.push({ gio_bat_dau: '09:00:00', gio_ket_thuc: '12:00:00', trang_thai: 1 });
  }
  const [services] = await connection.query(`
    SELECT s.dichvu_id AS id, s.thoi_luong AS duration
    FROM dichvu s JOIN danhmuc c ON c.danhmuc_id=s.danhmuc_id
    WHERE s.ten_dich_vu LIKE 'DEMO29%' AND s.trang_thai=1 AND c.trang_thai=1
    ORDER BY s.dichvu_id
  `);
  const minutes = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) + Number(time.slice(6, 8)) / 60;
  const service = services.find(item => shifts.some(shift => shift.trang_thai === 1 &&
    Math.ceil(minutes(shift.gio_bat_dau) / 30) * 30 + item.duration <= minutes(shift.gio_ket_thuc)));
  if (!service) throw new Error('Ca STAFF mẫu hoặc dịch vụ DEMO29 không còn khả dụng. Hãy kiểm tra dữ liệu đã có.');
  return {
    booking_date: date,
    booking_service_id: service.id,
    customer_email: emails[0],
    second_customer_email: secondLocalCustomer.email,
  };
}
