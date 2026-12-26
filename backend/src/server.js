import { createChatRuntime } from './modules/faq/runtime.js';
import { loadEnv } from './config/env.js';
import { createPool } from './config/database.js';
import { createMailer } from './services/mail.service.js';
import { createApp } from './app.js';
import { createReminderWorkerFromConfig } from './modules/reminders/index.js';

let pool, mailer, server, reminders;
try {
  const config = loadEnv();
  pool = createPool(config);
  mailer = createMailer(config);
  await pool.execute('SELECT user_id FROM `user` LIMIT 0');
  await pool.execute('SELECT hoso_id FROM hoso LIMIT 0');
  try {
    await pool.execute('SELECT id FROM chatbot_settings LIMIT 0');
  } catch (error) {
    if (error.code !== 'ER_NO_SUCH_TABLE') throw error;
    console.warn('Thiếu bảng chatbot. Chạy: npm run db:migrate -- --allow-main');
  }
  const runtime = await createChatRuntime({ pool, database: config.db.database });
  const app = createApp({ config, pool, mailer, ...runtime });
  // QLDA-31: background reminder worker, only when REMINDERS_ENABLED=true.
  reminders = createReminderWorkerFromConfig({ config, pool });
  server = app.listen(config.port, () => {
    console.log(`Backend: http://localhost:${config.port} | MySQL đã kết nối`);
    if (reminders) { reminders.start(); console.log('Nhắc lịch: đang chạy'); }
  });
  server.on('error', async error => { console.error(error.code === 'EADDRINUSE' ? 'Port đang được sử dụng' : 'Không thể khởi động HTTP server'); await pool.end(); mailer.close(); process.exitCode = 1; });
  const stop = () => server.close(async () => { await reminders?.stop(); await pool.end(); mailer.close(); });
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch (error) {
  console.error(error.code ? `Không thể khởi động Backend (${error.code}). Kiểm tra MySQL và cấu hình.` : error.message);
  if (pool) await pool.end();
  mailer?.close();
  process.exitCode = 1;
}
