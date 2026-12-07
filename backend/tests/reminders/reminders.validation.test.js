'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateReminderRequest, ReminderValidationError } = require('../../src/modules/reminders/reminders.validation');

const NOW = new Date('2026-12-10T00:00:00Z');

function validRequest(overrides = {}) {
  return {
    appointmentId: 15,
    customerName: 'Nguyễn Thị Lan',
    serviceName: 'Massage thư giãn',
    startTime: '2026-12-11T09:30:00+07:00',
    email: 'lan@example.com',
    phone: '0912 345 678',
    ...overrides,
  };
}

function errorsOf(input) {
  try {
    validateReminderRequest(input, NOW);
  } catch (error) {
    assert.ok(error instanceof ReminderValidationError);
    assert.equal(error.statusCode, 400);
    return error.details;
  }
  return assert.fail('Cần ném ReminderValidationError');
}

test('chuẩn hóa dữ liệu hợp lệ và mặc định dùng mọi kênh có thông tin liên hệ', () => {
  const reminder = validateReminderRequest(validRequest({ customerName: '  Lan  ' }), NOW);

  assert.equal(reminder.customerName, 'Lan');
  assert.equal(reminder.contact.phone, '+84912345678');
  assert.deepEqual(reminder.channels, ['email', 'sms']);
  assert.equal(reminder.startTime.toISOString(), '2026-12-11T02:30:00.000Z');
});

test('chỉ có email thì chỉ gửi kênh email', () => {
  const reminder = validateReminderRequest(validRequest({ phone: undefined }), NOW);
  assert.deepEqual(reminder.channels, ['email']);
});

test('chấp nhận các dạng số điện thoại di động Việt Nam', () => {
  for (const phone of ['0912345678', '+84912345678', '84912345678', '091-234-5678', '091.234.5678']) {
    assert.equal(validateReminderRequest(validRequest({ phone }), NOW).contact.phone, '+84912345678');
  }
});

test('loại bỏ kênh trùng lặp', () => {
  const reminder = validateReminderRequest(validRequest({ channels: ['sms', 'sms'] }), NOW);
  assert.deepEqual(reminder.channels, ['sms']);
});

test('từ chối số điện thoại và email sai định dạng', () => {
  assert.deepEqual(errorsOf(validRequest({ phone: '12345' })), ['Số điện thoại không hợp lệ.']);
  assert.deepEqual(errorsOf(validRequest({ phone: '0212345678' })), ['Số điện thoại không hợp lệ.']);
  assert.deepEqual(errorsOf(validRequest({ email: 'khong-hop-le' })), ['Email không hợp lệ.']);
  assert.deepEqual(errorsOf(validRequest({ email: 123 })), ['Email không hợp lệ.']);
});

test('từ chối thiếu trường bắt buộc và gom tất cả lỗi', () => {
  const errors = errorsOf({ email: 'lan@example.com' });
  assert.equal(errors.length, 4);
});

test('từ chối thời gian không hợp lệ hoặc lịch hẹn đã qua', () => {
  assert.deepEqual(errorsOf(validRequest({ startTime: 'hôm qua' })), ['Thời gian lịch hẹn không hợp lệ.']);
  assert.deepEqual(errorsOf(validRequest({ startTime: undefined })), ['Thời gian lịch hẹn không hợp lệ.']);
  assert.deepEqual(errorsOf(validRequest({ startTime: 1796000000000 })), ['Thời gian lịch hẹn không hợp lệ.']);
  assert.deepEqual(errorsOf(validRequest({ startTime: '2026-12-09T09:00:00+07:00' })), [
    'Lịch hẹn đã bắt đầu hoặc đã qua, không thể gửi nhắc lịch.',
  ]);
});

test('từ chối ký tự điều khiển trong tên (chặn chèn header email)', () => {
  assert.deepEqual(errorsOf(validRequest({ serviceName: 'Massage\r\nBcc: x@y.com' })), ['Tên dịch vụ chứa ký tự không hợp lệ.']);
});

test('từ chối kênh không hỗ trợ hoặc thiếu thông tin liên hệ của kênh', () => {
  assert.equal(errorsOf(validRequest({ channels: ['zalo'] })).length, 1);
  assert.equal(errorsOf(validRequest({ channels: [] })).length, 1);
  assert.deepEqual(errorsOf(validRequest({ channels: ['sms'], phone: undefined })), ['Thiếu số điện thoại để gửi qua kênh SMS.']);
  assert.deepEqual(errorsOf(validRequest({ channels: ['email'], email: undefined })), ['Thiếu email để gửi qua kênh email.']);
});

test('yêu cầu ít nhất một thông tin liên hệ khi không chọn kênh', () => {
  assert.deepEqual(errorsOf(validRequest({ email: undefined, phone: undefined })), [
    'Cần ít nhất một email hoặc số điện thoại hợp lệ để nhắc lịch.',
  ]);
});

test('từ chối đầu vào không phải object', () => {
  assert.equal(errorsOf(null).length, 1);
  assert.equal(errorsOf('abc').length, 1);
});
