import { z } from 'zod';
import { CHANNEL } from './reminders.constants.js';
import { createEmailChannel, createSimulatedSmsChannel, createSmtpTransporter } from './reminders.channels.js';
import { createReminderWorker } from './reminders.worker.js';

export { createReminderWorker } from './reminders.worker.js';
export { buildEmail, buildSms, formatAppointmentTime } from './reminders.templates.js';

/**
 * Reminder settings (read after config/env.js loaded backend/.env). Off unless REMINDERS_ENABLED=true.
 * Email needs MAIL_MODE=smtp (same SMTP_* / MAIL_FROM as the rest of the backend).
 */
export function loadReminderConfig(env = process.env) {
  const result = z.object({
    REMINDERS_ENABLED: z.enum(['true', 'false']).default('false'),
    REMINDER_POLL_INTERVAL_SECONDS: z.coerce.number().int().min(5).max(3600).default(60),
    REMINDER_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
  }).safeParse(env);
  if (!result.success) throw new Error(`Cấu hình nhắc lịch chưa hợp lệ: ${[...new Set(result.error.issues.map(i => i.path.join('.')))].join(', ')}. Xem backend/.env.example.`);
  return { enabled: result.data.REMINDERS_ENABLED === 'true', pollIntervalSeconds: result.data.REMINDER_POLL_INTERVAL_SECONDS, maxAttempts: result.data.REMINDER_MAX_ATTEMPTS };
}

/** Worker for server.js, or null when reminders are off. */
export function createReminderWorkerFromConfig({ config, pool, logger = console, env = process.env }) {
  const settings = loadReminderConfig(env);
  if (!settings.enabled) return null;
  const channels = { [CHANNEL.SMS]: createSimulatedSmsChannel({ logger }) };
  if (config.mailMode === 'smtp') channels[CHANNEL.EMAIL] = createEmailChannel({ transporter: createSmtpTransporter(config.smtp), from: config.smtp.from });
  else logger.info('[Nhắc lịch] MAIL_MODE=disabled: email nhắc lịch được giữ PENDING cho tới khi bật SMTP.');
  return createReminderWorker({ pool, channels, logger, pollIntervalSeconds: settings.pollIntervalSeconds, maxAttempts: settings.maxAttempts });
}
