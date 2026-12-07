'use strict';

const { REMINDER_CHANNEL, SEND_STATUS } = require('./reminders.constants');
const { ReminderValidationError } = require('./reminders.validation');

const MS_PER_MINUTE = 60_000;

/**
 * Kênh còn cần gửi cho một lịch hẹn: kênh có thông tin liên hệ và chưa gửi thành công.
 * Nhờ vậy khi một kênh lỗi, lần quét sau chỉ thử lại kênh đó, không gửi trùng kênh đã thành công.
 */
function pendingChannels({ email, phone, sentChannels = [] }) {
  const wanted = [];
  if (email) wanted.push(REMINDER_CHANNEL.EMAIL);
  if (phone) wanted.push(REMINDER_CHANNEL.SMS);
  return wanted.filter((channel) => !sentChannels.includes(channel));
}

/**
 * Tác vụ tự động nhắc lịch: định kỳ lấy các lịch hẹn sắp diễn ra và gửi nhắc qua Email/SMS.
 *
 * Nguồn dữ liệu và nơi lưu kết quả đi qua `repository` (module appointments/log nhắc lịch cung cấp):
 * - findDueAppointments({ from, to }): lịch hẹn đã xác nhận, bắt đầu trong (from, to], mỗi phần tử gồm
 *   { appointmentId, customerName, serviceName, startTime, email?, phone?, sentChannels? }.
 *   Kênh đã gửi thành công phải nằm trong `sentChannels` để không bị gửi lại.
 * - recordResults(appointmentId, results): lưu kết quả gửi (chỉ sent/failed).
 *
 * @param {object} deps
 * @param {{ enabled: boolean, sendReminder: Function }} deps.reminderService
 * @param {{ findDueAppointments: Function, recordResults: Function }} deps.repository
 * @param {number} deps.leadMinutes          nhắc trước giờ hẹn tối đa bao nhiêu phút
 * @param {number} deps.pollIntervalSeconds  chu kỳ quét
 * @param {{ info: Function, error: Function }} [deps.logger]
 * @param {() => Date} [deps.now]
 */
function createReminderDispatcher({
  reminderService,
  repository,
  leadMinutes,
  pollIntervalSeconds,
  logger = console,
  now = () => new Date(),
}) {
  let timer = null;
  let running = false;

  async function processAppointment(appointment, summary) {
    const channels = pendingChannels(appointment);
    if (channels.length === 0) return;

    summary.processed += 1;
    try {
      const { results } = await reminderService.sendReminder({ ...appointment, channels });
      // Kênh bị bỏ qua (chưa cấu hình) không phải kết quả gửi, không lưu để lần sau còn thử lại.
      const attempted = results.filter((result) => result.status !== SEND_STATUS.SKIPPED);
      if (attempted.length > 0) await repository.recordResults(appointment.appointmentId, attempted);
      for (const { status } of attempted) {
        if (status === SEND_STATUS.SENT) summary.sent += 1;
        else summary.failed += 1;
      }
    } catch (error) {
      summary.failed += 1;
      const reason = error instanceof ReminderValidationError ? error.details.join(' ') : error.message;
      logger.error(`[Nhắc lịch] Không xử lý được lịch hẹn ${appointment.appointmentId}: ${reason}`);
    }
  }

  /**
   * Quét và gửi nhắc một lượt. Bỏ qua nếu lượt trước chưa xong hoặc dịch vụ đang tắt.
   * @returns {Promise<{ processed: number, sent: number, failed: number } | null>}
   */
  async function runOnce() {
    if (running || !reminderService.enabled) return null;
    running = true;

    const summary = { processed: 0, sent: 0, failed: 0 };
    try {
      const from = now();
      const to = new Date(from.getTime() + leadMinutes * MS_PER_MINUTE);
      const appointments = await repository.findDueAppointments({ from, to });
      // Gửi tuần tự để không quá tải SMTP/nhà cung cấp SMS.
      for (const appointment of appointments) {
        await processAppointment(appointment, summary);
      }
      if (summary.processed > 0) {
        logger.info(`[Nhắc lịch] Lượt quét: ${summary.processed} lịch hẹn, ${summary.sent} gửi thành công, ${summary.failed} lỗi.`);
      }
    } catch (error) {
      logger.error(`[Nhắc lịch] Lượt quét thất bại: ${error.message}`);
    } finally {
      running = false;
    }
    return summary;
  }

  function start() {
    if (timer) return;
    if (!reminderService.enabled) {
      logger.info('[Nhắc lịch] REMINDERS_ENABLED đang tắt, không khởi động tác vụ nhắc lịch.');
      return;
    }
    timer = setInterval(runOnce, pollIntervalSeconds * 1000);
    timer.unref(); // không giữ tiến trình sống chỉ vì tác vụ này
    runOnce();
  }

  function stop() {
    clearInterval(timer);
    timer = null;
  }

  return { start, stop, runOnce };
}

module.exports = { createReminderDispatcher };
