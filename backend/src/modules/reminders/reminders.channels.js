'use strict';

const { randomUUID } = require('node:crypto');
const nodemailer = require('nodemailer');
const { REMINDER_CHANNEL } = require('./reminders.constants');
const { maskPhone } = require('./reminders.mask');

/**
 * Mỗi kênh có dạng { name, send({ to, content }) } và trả về { providerMessageId }.
 * Lỗi gửi được ném ra để service ghi nhận kết quả "failed".
 */

const SMTP_TIMEOUT_MS = 10_000;
const SMTPS_PORT = 465;

function createSmtpTransporter({ host, port, user, password }) {
  return nodemailer.createTransport({
    host,
    port,
    secure: port === SMTPS_PORT,
    auth: user ? { user, pass: password } : undefined,
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
  });
}

/**
 * @param {{ transporter: { sendMail: Function }, from: string }} deps
 */
function createEmailChannel({ transporter, from }) {
  return {
    name: REMINDER_CHANNEL.EMAIL,
    async send({ to, content }) {
      const info = await transporter.sendMail({
        from,
        to,
        subject: content.subject,
        text: content.text,
        html: content.html,
      });
      if (info.rejected && info.rejected.length > 0) {
        throw new Error('Máy chủ email từ chối địa chỉ người nhận.');
      }
      return { providerMessageId: info.messageId };
    },
  };
}

/**
 * Nhà cung cấp SMS thử nghiệm: chỉ ghi log, không gửi tin thật.
 * Khi chốt nhà cung cấp SMS thật, viết provider mới cùng giao diện send({ to, text }).
 */
function createSimulatedSmsProvider({ logger = console } = {}) {
  return {
    async send({ to, text }) {
      logger.info(`[SMS thử nghiệm] Gửi tới ${maskPhone(to)} (${text.length} ký tự).`);
      return { providerMessageId: `sim-${randomUUID()}` };
    },
  };
}

/**
 * @param {{ provider: { send: Function } }} deps
 */
function createSmsChannel({ provider }) {
  return {
    name: REMINDER_CHANNEL.SMS,
    async send({ to, content }) {
      return provider.send({ to, text: content.text });
    },
  };
}

module.exports = {
  createSmtpTransporter,
  createEmailChannel,
  createSimulatedSmsProvider,
  createSmsChannel,
};
