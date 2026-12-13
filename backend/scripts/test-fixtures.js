import { loadTestConfig } from './test-database.js';
import { createPool, runInTransaction } from '../src/config/database.js';
import { seedTestAccounts, validateFixturePassword } from './seed-test-accounts.js';

let pool;
try {
  const config = loadTestConfig();
  const password = process.env.TEST_ACCOUNT_PASSWORD;
  validateFixturePassword(password);
  pool = createPool(config);
  const accounts = await runInTransaction(pool, connection => seedTestAccounts(connection, password, { reset: true }));
  for (const { role, email } of accounts) console.log(role + ': ' + email);
  console.log('Dùng mật khẩu bạn vừa cấu hình; script không in mật khẩu.');
} catch (error) {
  console.error(error.code ?? error.message);
  process.exitCode = 1;
} finally {
  if (pool) await pool.end();
}
