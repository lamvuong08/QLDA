import { loadEnv } from '../src/config/env.js';
import { createPool } from '../src/config/database.js';
let pool;
try {
  pool = createPool(loadEnv());
  const [[row]] = await pool.execute('SELECT DATABASE() AS schema_name, VERSION() AS version');
  const [tables] = await pool.execute('SHOW TABLES');
  await pool.execute('SELECT user_id, reset_token_hash, reset_token_expires_at FROM `user` LIMIT 0');
  await pool.execute('SELECT user_id, gioi_tinh FROM hoso LIMIT 0');
  console.log(JSON.stringify({ ...row, table_count: tables.length, account_tables: 'OK' }));
} catch (error) { console.error(error.code ?? error.message); process.exitCode = 1; }
finally { if (pool) await pool.end(); }
