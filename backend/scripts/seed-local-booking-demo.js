import { bookingTestAccounts, localBookingAccounts, secondLocalCustomer } from './seed-test-accounts.js';
import { createAppointmentsRepository } from '../src/modules/appointments/appointments.repository.js';

const userTable = '`user`';

async function findFixtures(connection, accounts) {
  const emails = accounts.map(account => account.email);
  const placeholders = emails.map(() => '?').join(', ');
  const [fixtures] = await connection.execute(
    'SELECT user_id, email, role, trang_thai FROM ' + userTable + ' WHERE email IN (' + placeholders + ')', emails,
  );
  const byEmail = new Map(fixtures.map(account => [account.email.toLowerCase(), account]));
  for (const { email, role } of accounts) {
    const account = byEmail.get(email);
    if (account?.role !== role || account.trang_thai !== 1) {
      throw new Error('Tài khoản mẫu ' + email + ' đang bị khóa hoặc sai vai trò.');
    }
  }
  return byEmail;
}

async function ensureDemoShift(connection, staffId, date) {
  const [shifts] = await connection.execute(
    'SELECT gio_bat_dau, gio_ket_thuc, trang_thai FROM lichlamviec WHERE nhanvien_id=? AND ngay=? FOR UPDATE',
    [staffId, date],
  );
  if (!shifts.length) {
    await connection.execute(
      "INSERT INTO lichlamviec(nhanvien_id,ngay,gio_bat_dau,gio_ket_thuc) VALUES (?,?,'09:00:00','12:00:00')",
      [staffId, date],
    );
    shifts.push({ gio_bat_dau: '09:00:00', gio_ket_thuc: '12:00:00', trang_thai: 1 });
  }
  return shifts;
}

export async function seedLocalBookingDemo(connection) {
  const byEmail = await findFixtures(connection, localBookingAccounts);
  const staff = byEmail.get(localBookingAccounts.find(account => account.role === 'STAFF').email);
  const [[{ date }]] = await connection.query(
    "SELECT DATE_FORMAT(DATE(UTC_TIMESTAMP()+INTERVAL 7 HOUR)+INTERVAL 1 DAY, '%Y-%m-%d') AS date",
  );
  const shifts = await ensureDemoShift(connection, staff.user_id, date);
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
    customer_email: localBookingAccounts[0].email,
    second_customer_email: secondLocalCustomer.email,
  };
}

export async function seedBookingTestFixtures(connection) {
  const byEmail = await findFixtures(connection, bookingTestAccounts);
  const [primary, secondary] = bookingTestAccounts
    .filter(account => account.role === 'STAFF').map(account => byEmail.get(account.email).user_id);
  const customers = bookingTestAccounts.filter(account => account.role === 'CUSTOMER').map(account => account.email);
  const [[{ tomorrow, secondDay, thirdDay }]] = await connection.query(
    "SELECT DATE_FORMAT(today + INTERVAL 1 DAY, '%Y-%m-%d') AS tomorrow, " +
    "DATE_FORMAT(today + INTERVAL 2 DAY, '%Y-%m-%d') AS secondDay, " +
    "DATE_FORMAT(today + INTERVAL 3 DAY, '%Y-%m-%d') AS thirdDay " +
    "FROM (SELECT DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR) AS today) AS vietnam",
  );
  await ensureDemoShift(connection, primary, tomorrow);
  await ensureDemoShift(connection, primary, secondDay);
  await ensureDemoShift(connection, secondary, secondDay);
  const repo = createAppointmentsRepository(connection);
  const [[service]] = await connection.execute(
    "SELECT d.dichvu_id AS id FROM dichvu d JOIN danhmuc c ON c.danhmuc_id=d.danhmuc_id " +
    "WHERE d.ten_dich_vu='DEMO29 Massage thư giãn' AND d.trang_thai=1 AND c.trang_thai=1 ORDER BY d.dichvu_id LIMIT 1",
  );
  if (!service) throw new Error('Dịch vụ mẫu DEMO29 Massage thư giãn không khả dụng.');
  const scenarios = [];
  for (const [date, expectedStaff] of [[tomorrow, 1], [secondDay, 2], [thirdDay, 0]]) {
    const records = await repo.shifts(date);
    scenarios.push({ date, expected_staff_on_new_schema: expectedStaff, active_staff: new Set(records.map(row => row.staffId)).size });
  }
  return { booking_service_id: service.id, customer_email: customers[0], second_customer_email: customers[1], scenarios };
}
