import { loadTestConfig } from './test-database.js';
import { createPool } from '../src/config/database.js';
import { hashPassword } from '../src/utils/password.js';
let pool;
try {
  const config = loadTestConfig();
  const password = process.env.TEST_ACCOUNT_PASSWORD;
  if (!password || !password.trim() || [...password].length < 8 || Buffer.byteLength(password) > 72) throw new Error('Điền TEST_ACCOUNT_PASSWORD hợp lệ trong .env.test');
  pool = createPool(config);
  const hash = await hashPassword(password);
  for (const role of ['CUSTOMER', 'STAFF', 'ADMIN']) {
    const email = `qlda28-fixture-${role.toLowerCase()}@example.test`;
    await pool.execute('INSERT INTO `user` (email, password_hash, ho_ten, sdt, role, trang_thai) VALUES (?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE password_hash = ?, sdt = ?, role = ?, trang_thai = 1, reset_token_hash = NULL, reset_token_expires_at = NULL', [email, hash, `QLDA28 fixture ${role}`, '0901234567', role, hash, '0901234567', role]);
    console.log(`${role}: ${email}`);
  }
  console.log('Dùng mật khẩu bạn vừa cấu hình; script không in mật khẩu.');
} catch (error) { console.error(error.code ?? error.message); process.exitCode = 1; }
finally { if (pool) await pool.end(); }
