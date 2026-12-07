'use strict';

/** Kênh gửi nhắc lịch được hỗ trợ (YC04). */
const REMINDER_CHANNEL = Object.freeze({
  EMAIL: 'email',
  SMS: 'sms',
});

/** Kết quả gửi của từng kênh. */
const SEND_STATUS = Object.freeze({
  SENT: 'sent',
  FAILED: 'failed',
  SKIPPED: 'skipped',
});

const DEFAULT_SPA_NAME = 'Mộc An Spa';
const DEFAULT_TIME_ZONE = 'Asia/Ho_Chi_Minh';

module.exports = {
  REMINDER_CHANNEL,
  SEND_STATUS,
  DEFAULT_SPA_NAME,
  DEFAULT_TIME_ZONE,
};
