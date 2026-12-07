'use strict';

const { REMINDER_CHANNEL } = require('./reminders.constants');

const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Di động Việt Nam: 0xxxxxxxxx, 84xxxxxxxxx hoặc +84xxxxxxxxx (đầu số 3, 5, 7, 8, 9).
const VN_MOBILE_PATTERN = /^(?:\+?84|0)([35789]\d{8})$/;
// Ký tự điều khiển (gồm xuống dòng) không được có trong tiêu đề email hay nội dung SMS.
const CONTROL_CHARS_PATTERN = /[\u0000-\u001F\u007F]/;

class ReminderValidationError extends Error {
  /** @param {string[]} details danh sách lỗi dữ liệu đầu vào */
  constructor(details) {
    super('Dữ liệu nhắc lịch không hợp lệ.');
    this.name = 'ReminderValidationError';
    this.statusCode = 400;
    this.details = details;
  }
}

function readText(value, label, errors) {
  if (typeof value !== 'string' || value.trim() === '') {
    errors.push(`${label} là bắt buộc.`);
    return null;
  }
  const text = value.trim();
  if (text.length > MAX_NAME_LENGTH) {
    errors.push(`${label} tối đa ${MAX_NAME_LENGTH} ký tự.`);
    return null;
  }
  if (CONTROL_CHARS_PATTERN.test(text)) {
    errors.push(`${label} chứa ký tự không hợp lệ.`);
    return null;
  }
  return text;
}

function readEmail(value, errors) {
  if (value === undefined || value === null || value === '') return null;
  const email = typeof value === 'string' ? value.trim() : '';
  if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    errors.push('Email không hợp lệ.');
    return null;
  }
  return email;
}

/** Chuẩn hóa số điện thoại về dạng +84xxxxxxxxx. */
function readPhone(value, errors) {
  if (value === undefined || value === null || value === '') return null;
  const compact = typeof value === 'string' ? value.replace(/[\s.-]/g, '') : '';
  const match = VN_MOBILE_PATTERN.exec(compact);
  if (!match) {
    errors.push('Số điện thoại không hợp lệ.');
    return null;
  }
  return `+84${match[1]}`;
}

function readStartTime(value, now, errors) {
  const isDateInput = value instanceof Date || (typeof value === 'string' && value.trim() !== '');
  const startTime = isDateInput ? new Date(value) : new Date(NaN);
  if (Number.isNaN(startTime.getTime())) {
    errors.push('Thời gian lịch hẹn không hợp lệ.');
    return null;
  }
  if (startTime <= now) {
    errors.push('Lịch hẹn đã bắt đầu hoặc đã qua, không thể gửi nhắc lịch.');
    return null;
  }
  return startTime;
}

function readAppointmentId(value, errors) {
  const valid = (typeof value === 'string' && value.trim() !== '') || Number.isInteger(value);
  if (!valid) {
    errors.push('Mã lịch hẹn là bắt buộc.');
    return null;
  }
  return value;
}

/** Kênh mặc định: mọi kênh mà khách có thông tin liên hệ. */
function resolveChannels(requested, contact, errors) {
  if (requested === undefined) {
    const channels = [];
    if (contact.email) channels.push(REMINDER_CHANNEL.EMAIL);
    if (contact.phone) channels.push(REMINDER_CHANNEL.SMS);
    if (channels.length === 0) errors.push('Cần ít nhất một email hoặc số điện thoại hợp lệ để nhắc lịch.');
    return channels;
  }

  const known = Object.values(REMINDER_CHANNEL);
  if (!Array.isArray(requested) || requested.length === 0 || requested.some((c) => !known.includes(c))) {
    errors.push(`Kênh gửi phải là danh sách không rỗng gồm: ${known.join(', ')}.`);
    return [];
  }
  const channels = [...new Set(requested)];
  if (channels.includes(REMINDER_CHANNEL.EMAIL) && !contact.email) errors.push('Thiếu email để gửi qua kênh email.');
  if (channels.includes(REMINDER_CHANNEL.SMS) && !contact.phone) errors.push('Thiếu số điện thoại để gửi qua kênh SMS.');
  return channels;
}

/**
 * Kiểm tra và chuẩn hóa yêu cầu nhắc lịch.
 *
 * @param {object} input
 * @param {string|number} input.appointmentId
 * @param {string} input.customerName
 * @param {string} input.serviceName
 * @param {Date|string} input.startTime  Date hoặc chuỗi ISO 8601 có múi giờ (vd. 2026-12-11T09:30:00+07:00)
 * @param {string} [input.email]
 * @param {string} [input.phone]
 * @param {string[]} [input.channels]    mặc định: mọi kênh có thông tin liên hệ
 * @param {Date} now                     thời điểm hiện tại, để kiểm tra lịch hẹn chưa qua
 * @throws {ReminderValidationError}
 */
function validateReminderRequest(input, now) {
  if (input === null || typeof input !== 'object') {
    throw new ReminderValidationError(['Yêu cầu nhắc lịch là bắt buộc.']);
  }

  const errors = [];
  const appointmentId = readAppointmentId(input.appointmentId, errors);
  const customerName = readText(input.customerName, 'Tên khách hàng', errors);
  const serviceName = readText(input.serviceName, 'Tên dịch vụ', errors);
  const startTime = readStartTime(input.startTime, now, errors);
  const contact = {
    email: readEmail(input.email, errors),
    phone: readPhone(input.phone, errors),
  };
  const channels = resolveChannels(input.channels, contact, errors);

  if (errors.length > 0) throw new ReminderValidationError(errors);

  return { appointmentId, customerName, serviceName, startTime, contact, channels };
}

module.exports = { validateReminderRequest, ReminderValidationError };
