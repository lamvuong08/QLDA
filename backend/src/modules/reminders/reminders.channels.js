import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import { CHANNEL } from './reminders.constants.js';
import { buildEmail, buildSms } from './reminders.templates.js';
import { maskPhone } from './reminders.mask.js';

/**
 * Each channel: send(job) -> { providerMessageId }. A failed send throws; the worker records it.
 * Email reuses the backend SMTP settings (MAIL_MODE=smtp, SMTP_*, MAIL_FROM) from config/env.js.
 */
const SMTP_TIMEOUT_MS = 10_000;

export function createSmtpTransporter(smtp) {
  return nodemailer.createTransport({
    host: smtp.host, port: smtp.port, secure: smtp.port === 465,
    ...(smtp.user ? { auth: { user: smtp.user, pass: smtp.password } } : {}),
    connectionTimeout: SMTP_TIMEOUT_MS, greetingTimeout: SMTP_TIMEOUT_MS, socketTimeout: SMTP_TIMEOUT_MS,
  });
}

export function createEmailChannel({ transporter, from }) {
  return {
    name: CHANNEL.EMAIL,
    async send(job) {
      const info = await transporter.sendMail({ from, to: job.recipient, ...buildEmail(job) });
      if (!info.accepted?.length) throw Object.assign(new Error('Recipient rejected'), { code: 'EENVELOPE' });
      return { providerMessageId: info.messageId };
    },
    close: () => transporter.close?.(),
  };
}

/** Test SMS provider: logs only (masked), sends nothing. Replace when an SMS vendor is chosen. */
export function createSimulatedSmsChannel({ logger = console } = {}) {
  return {
    name: CHANNEL.SMS,
    async send(job) {
      const { text } = buildSms(job);
      logger.info(`[SMS thử nghiệm] Gửi tới ${maskPhone(job.recipient)} (${text.length} ký tự).`);
      return { providerMessageId: `sim-${randomUUID()}` };
    },
  };
}
