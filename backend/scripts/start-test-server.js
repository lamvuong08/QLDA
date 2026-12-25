import { createChatRuntime } from '../src/modules/faq/runtime.js';
import { loadTestConfig } from './test-database.js';
import { createPool } from '../src/config/database.js';
import { writeRequestLog } from '../src/middlewares/requestLogger.js';
import { createApp } from '../src/app.js';
import { createMailer } from '../src/services/mail.service.js';
let pool, mailer, server;
try {
  // Refuse the main schema before creating a connection or accepting requests.
  const config = loadTestConfig();
  pool = createPool(config);
  await pool.execute('SELECT user_id FROM `user` LIMIT 0');
  mailer = createMailer(config);
  const runtime = await createChatRuntime({ pool, database: config.db.database });
  server = createApp({ config, pool, mailer, ...runtime, logRequest: writeRequestLog }).listen(config.port, 'localhost', () => console.log(`Backend TEST: http://localhost:${config.port} | schema ${config.db.database}`));
  server.on('error', async error => { console.error(error.code === 'EADDRINUSE' ? 'Port test đang được sử dụng' : 'Không thể mở backend test'); await pool.end(); mailer.close(); process.exitCode = 1; });
  const stop = () => server.close(async () => { await pool.end(); mailer.close(); });
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
} catch (error) {
  console.error(error.code ?? error.message);
  if (pool) await pool.end();
  mailer?.close(); process.exitCode = 1;
}
