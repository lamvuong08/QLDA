import { hashPassword } from '../src/utils/password.js';

const testAccounts = ['CUSTOMER', 'STAFF', 'ADMIN'].map(role => ({
  role, email: 'qlda28-fixture-' + role.toLowerCase() + '@example.test',
}));

export const bookingTestAccounts = [
  ...testAccounts,
  { role: 'CUSTOMER', email: 'qlda92-fixture-customer2@example.test' },
  { role: 'STAFF', email: 'qlda92-fixture-staff2@example.test' },
];

export const localAccounts = [
  { role: 'CUSTOMER', email: 'custom@gmail.com' },
  { role: 'STAFF', email: 'staff@gmail.com' },
  { role: 'ADMIN', email: 'admin@gmail.com' },
];

export const secondLocalCustomer = { role: 'CUSTOMER', email: 'custom2@gmail.com' };
export const localBookingAccounts = [...localAccounts, secondLocalCustomer];

export function validateFixturePassword(password, variable = 'TEST_ACCOUNT_PASSWORD', file = '.env.test') {
  if (!password || !password.trim() || [...password].length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('Điền ' + variable + ' hợp lệ trong ' + file);
  }
}

export async function seedTestAccounts(connection, password, { reset = false, skipExisting = false, entries = testAccounts } = {}) {
  validateFixturePassword(password);
  const hash = await hashPassword(password);
  const emails = [];
  for (const { role, email } of entries) {
    const phone = '0901234567';
    const values = [email, hash, 'QLDA28 fixture ' + role, phone, role];
    const suffix = reset
      ? ' ON DUPLICATE KEY UPDATE password_hash = ?, sdt = ?, role = ?, trang_thai = 1, reset_token_hash = NULL, reset_token_expires_at = NULL'
      : ' ON DUPLICATE KEY UPDATE user_id = user_id';
    if (reset) values.push(hash, phone, role);
    if (skipExisting) {
      const [rows] = await connection.execute('SELECT user_id FROM `user` WHERE email = ?', [email]);
      if (rows.length) continue;
    }
    await connection.execute('INSERT INTO `user` (email, password_hash, ho_ten, sdt, role, trang_thai) VALUES (?, ?, ?, ?, ?, 1)' + (skipExisting ? '' : suffix), values);
    emails.push({ role, email });
  }
  return emails;
}
