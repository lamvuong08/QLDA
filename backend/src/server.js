import { loadEnv } from './config/env.js';
import { createPool } from './config/database.js';
import { createMailer } from './services/mail.service.js';
import { createApp } from './app.js';

let pool, mailer, server;
try {
  const config = loadEnv();
  pool = createPool(config);
  mailer = createMailer(config);
  await pool.execute('SELECT user_id FROM `user` LIMIT 0');
  await pool.execute('SELECT hoso_id FROM hoso LIMIT 0');
  const app = createApp({ config, pool, mailer });
  server = app.listen(config.port, () => console.log(`Backend: http://localhost:${config.port} | MySQL đã kết nối`));
  server.on('error', async error => { console.error(error.code === 'EADDRINUSE' ? 'Port đang được sử dụng' : 'Không thể khởi động HTTP server'); await pool.end(); mailer.close(); process.exitCode = 1; });
  const stop = () => server.close(async () => { await pool.end(); mailer.close(); });
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch (error) {
  console.error(error.code ? `Không thể khởi động Backend (${error.code}). Kiểm tra MySQL và cấu hình.` : error.message);
  if (pool) await pool.end();
  mailer?.close();
  process.exitCode = 1;
}
