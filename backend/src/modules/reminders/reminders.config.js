'use strict';

/**
 * Đọc cấu hình nhắc lịch từ biến môi trường (xem backend/.env.example).
 * Khi REMINDERS_ENABLED khác "true", không đòi hỏi cấu hình SMTP.
 *
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ enabled: boolean, emailFrom: string|null, smtp: object|null }}
 * @throws {Error} khi bật nhắc lịch nhưng cấu hình SMTP không hợp lệ
 */
function loadReminderConfig(env = process.env) {
  const enabled = env.REMINDERS_ENABLED === 'true';
  const host = (env.SMTP_HOST || '').trim();

  // Chưa cấu hình SMTP: bỏ qua kênh email thay vì chặn cả dịch vụ (SMS thử nghiệm vẫn chạy).
  if (!enabled || !host) {
    return { enabled, emailFrom: null, smtp: null };
  }

  const port = Number(env.SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('SMTP_PORT không hợp lệ: cần số nguyên từ 1 đến 65535.');
  }
  const emailFrom = (env.EMAIL_FROM || '').trim();
  if (!emailFrom) {
    throw new Error('Thiếu EMAIL_FROM: cần địa chỉ người gửi khi bật nhắc lịch qua email.');
  }

  return {
    enabled,
    emailFrom,
    smtp: { host, port, user: env.SMTP_USER || '', password: env.SMTP_PASSWORD || '' },
  };
}

const DEFAULT_LEAD_MINUTES = 24 * 60;
const DEFAULT_POLL_INTERVAL_SECONDS = 60;

function readPositiveInteger(value, fallback, name) {
  if (value === undefined || String(value).trim() === '') return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) {
    throw new Error(`${name} không hợp lệ: cần số nguyên dương.`);
  }
  return number;
}

/**
 * Cấu hình tác vụ tự động nhắc lịch.
 * - REMINDER_LEAD_MINUTES: nhắc các lịch hẹn bắt đầu trong khoảng này (mặc định 1440 phút = 24 giờ).
 * - REMINDER_POLL_INTERVAL_SECONDS: chu kỳ quét lịch hẹn (mặc định 60 giây).
 *
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ leadMinutes: number, pollIntervalSeconds: number }}
 */
function loadDispatcherConfig(env = process.env) {
  return {
    leadMinutes: readPositiveInteger(env.REMINDER_LEAD_MINUTES, DEFAULT_LEAD_MINUTES, 'REMINDER_LEAD_MINUTES'),
    pollIntervalSeconds: readPositiveInteger(
      env.REMINDER_POLL_INTERVAL_SECONDS,
      DEFAULT_POLL_INTERVAL_SECONDS,
      'REMINDER_POLL_INTERVAL_SECONDS',
    ),
  };
}

module.exports = { loadReminderConfig, loadDispatcherConfig };
