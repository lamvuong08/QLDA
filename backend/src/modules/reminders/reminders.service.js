'use strict';

const {
  REMINDER_CHANNEL,
  SEND_STATUS,
  DEFAULT_SPA_NAME,
  DEFAULT_TIME_ZONE,
} = require('./reminders.constants');
const { validateReminderRequest } = require('./reminders.validation');
const { buildEmailContent, buildSmsContent } = require('./reminders.templates');
const { maskEmail, maskPhone } = require('./reminders.mask');

/** Mỗi kênh dùng trường liên hệ, mẫu nội dung và cách che dữ liệu riêng. */
const CHANNEL_SETTINGS = Object.freeze({
  [REMINDER_CHANNEL.EMAIL]: { contactKey: 'email', buildContent: buildEmailContent, mask: maskEmail },
  [REMINDER_CHANNEL.SMS]: { contactKey: 'phone', buildContent: buildSmsContent, mask: maskPhone },
});

/**
 * Dịch vụ nhắc lịch: gửi nhắc lịch hẹn qua Email/SMS thử nghiệm.
 *
 * Một kênh lỗi không làm hỏng kênh còn lại; kết quả từng kênh được trả về để nơi gọi
 * (module appointments/log nhắc lịch) lưu lại.
 *
 * @param {object} deps
 * @param {Partial<Record<'email'|'sms', { send: Function }>>} deps.channels  các kênh đã cấu hình
 * @param {boolean} [deps.enabled=false]  tương ứng REMINDERS_ENABLED
 * @param {{ info: Function, error: Function }} [deps.logger]
 * @param {() => Date} [deps.now]
 * @param {string} [deps.spaName]
 * @param {string} [deps.timeZone]
 */
function createReminderService({
  channels,
  enabled = false,
  logger = console,
  now = () => new Date(),
  spaName = DEFAULT_SPA_NAME,
  timeZone = DEFAULT_TIME_ZONE,
}) {
  const templateOptions = { spaName, timeZone };

  function result(channel, status, extra = {}) {
    return { channel, status, attemptedAt: now().toISOString(), ...extra };
  }

  async function deliver(channelName, reminder) {
    if (!enabled) {
      return result(channelName, SEND_STATUS.SKIPPED, { reason: 'Dịch vụ nhắc lịch đang tắt (REMINDERS_ENABLED).' });
    }

    const channel = channels[channelName];
    if (!channel) {
      return result(channelName, SEND_STATUS.SKIPPED, { reason: 'Kênh gửi chưa được cấu hình.' });
    }

    const { contactKey, buildContent, mask } = CHANNEL_SETTINGS[channelName];
    const recipient = reminder.contact[contactKey];
    try {
      const content = buildContent(reminder, templateOptions);
      const { providerMessageId } = await channel.send({ to: recipient, content });
      logger.info(`[Nhắc lịch] Đã gửi ${channelName} cho lịch hẹn ${reminder.appointmentId} tới ${mask(recipient)}.`);
      return result(channelName, SEND_STATUS.SENT, { providerMessageId });
    } catch (error) {
      logger.error(`[Nhắc lịch] Gửi ${channelName} thất bại cho lịch hẹn ${reminder.appointmentId} (${mask(recipient)}): ${error.message}`);
      return result(channelName, SEND_STATUS.FAILED, { error: error.message });
    }
  }

  /**
   * Gửi nhắc lịch qua các kênh được chọn.
   *
   * @param {object} request xem validateReminderRequest
   * @returns {Promise<{ appointmentId: string|number, results: object[] }>}
   * @throws {ReminderValidationError} khi dữ liệu đầu vào không hợp lệ
   */
  async function sendReminder(request) {
    const reminder = validateReminderRequest(request, now());
    const results = await Promise.all(reminder.channels.map((name) => deliver(name, reminder)));
    return { appointmentId: reminder.appointmentId, results };
  }

  return { enabled, sendReminder };
}

module.exports = { createReminderService };
