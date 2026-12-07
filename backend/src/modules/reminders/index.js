'use strict';

const { loadReminderConfig, loadDispatcherConfig } = require('./reminders.config');
const {
  createSmtpTransporter,
  createEmailChannel,
  createSimulatedSmsProvider,
  createSmsChannel,
} = require('./reminders.channels');
const { createReminderService } = require('./reminders.service');
const { createReminderDispatcher } = require('./reminders.dispatcher');
const { ReminderValidationError } = require('./reminders.validation');
const { REMINDER_CHANNEL, SEND_STATUS } = require('./reminders.constants');

/**
 * Tạo dịch vụ nhắc lịch từ biến môi trường: email qua SMTP thử nghiệm, SMS mô phỏng.
 *
 * @param {{ env?: NodeJS.ProcessEnv, logger?: object }} [options]
 */
function createReminderServiceFromEnv({ env = process.env, logger = console } = {}) {
  const config = loadReminderConfig(env);

  const channels = {
    [REMINDER_CHANNEL.SMS]: createSmsChannel({ provider: createSimulatedSmsProvider({ logger }) }),
  };
  if (config.smtp) {
    channels[REMINDER_CHANNEL.EMAIL] = createEmailChannel({
      transporter: createSmtpTransporter(config.smtp),
      from: config.emailFrom,
    });
  }

  return createReminderService({ channels, enabled: config.enabled, logger });
}

/**
 * Tạo tác vụ tự động nhắc lịch (gọi `.start()` khi khởi động server, `.stop()` khi tắt).
 *
 * @param {{ repository: { findDueAppointments: Function, recordResults: Function }, env?: NodeJS.ProcessEnv, logger?: object }} options
 */
function createReminderDispatcherFromEnv({ repository, env = process.env, logger = console }) {
  return createReminderDispatcher({
    reminderService: createReminderServiceFromEnv({ env, logger }),
    repository,
    logger,
    ...loadDispatcherConfig(env),
  });
}

module.exports = {
  createReminderDispatcherFromEnv,
  createReminderServiceFromEnv,
  createReminderService,
  createReminderDispatcher,
  ReminderValidationError,
  REMINDER_CHANNEL,
  SEND_STATUS,
};
