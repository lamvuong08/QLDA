'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createReminderService, ReminderValidationError } = require('../../src/modules/reminders');
const { createEmailChannel, createSmsChannel, createSimulatedSmsProvider } = require('../../src/modules/reminders/reminders.channels');
const { buildEmailContent, buildSmsContent } = require('../../src/modules/reminders/reminders.templates');
const { loadReminderConfig } = require('../../src/modules/reminders/reminders.config');

const NOW = new Date('2026-12-10T00:00:00Z');
const TEMPLATE_OPTIONS = { spaName: 'Mộc An Spa', timeZone: 'Asia/Ho_Chi_Minh' };

const silentLogger = { info() {}, error() {} };

function request(overrides = {}) {
  return {
    appointmentId: 'APT-1',
    customerName: 'Lan',
    serviceName: 'Massage thư giãn',
    startTime: '2026-12-11T09:30:00+07:00',
    email: 'lan@example.com',
    phone: '0912345678',
    ...overrides,
  };
}

function fakeChannel(behavior = async () => ({ providerMessageId: 'msg-1' })) {
  const calls = [];
  return {
    calls,
    async send(message) {
      calls.push(message);
      return behavior(message);
    },
  };
}

function buildService({ channels, enabled = true } = {}) {
  return createReminderService({ channels, enabled, logger: silentLogger, now: () => NOW });
}

test('gửi qua cả hai kênh và trả kết quả từng kênh', async () => {
  const email = fakeChannel();
  const sms = fakeChannel(async () => ({ providerMessageId: 'sms-1' }));
  const service = buildService({ channels: { email, sms } });

  const { appointmentId, results } = await service.sendReminder(request());

  assert.equal(appointmentId, 'APT-1');
  assert.deepEqual(
    results.map(({ channel, status, providerMessageId }) => ({ channel, status, providerMessageId })),
    [
      { channel: 'email', status: 'sent', providerMessageId: 'msg-1' },
      { channel: 'sms', status: 'sent', providerMessageId: 'sms-1' },
    ],
  );
  assert.equal(email.calls[0].to, 'lan@example.com');
  assert.equal(sms.calls[0].to, '+84912345678');
  assert.match(email.calls[0].content.subject, /09:30, 11\/12\/2026/);
});

test('một kênh lỗi không ảnh hưởng kênh còn lại', async () => {
  const email = fakeChannel(async () => {
    throw new Error('SMTP timeout');
  });
  const sms = fakeChannel();
  const service = buildService({ channels: { email, sms } });

  const { results } = await service.sendReminder(request());

  assert.equal(results[0].status, 'failed');
  assert.equal(results[0].error, 'SMTP timeout');
  assert.equal(results[1].status, 'sent');
});

test('chỉ gửi các kênh được yêu cầu', async () => {
  const email = fakeChannel();
  const sms = fakeChannel();
  const service = buildService({ channels: { email, sms } });

  const { results } = await service.sendReminder(request({ channels: ['sms'] }));

  assert.deepEqual(results.map((r) => r.channel), ['sms']);
  assert.equal(email.calls.length, 0);
});

test('kênh chưa cấu hình được ghi nhận là skipped', async () => {
  const sms = fakeChannel();
  const service = buildService({ channels: { sms } });

  const { results } = await service.sendReminder(request());

  assert.equal(results[0].channel, 'email');
  assert.equal(results[0].status, 'skipped');
  assert.equal(results[1].status, 'sent');
});

test('tắt dịch vụ (REMINDERS_ENABLED) thì không gửi gì', async () => {
  const email = fakeChannel();
  const sms = fakeChannel();
  const service = buildService({ channels: { email, sms }, enabled: false });

  const { results } = await service.sendReminder(request());

  assert.ok(results.every((r) => r.status === 'skipped'));
  assert.equal(email.calls.length + sms.calls.length, 0);
});

test('dữ liệu không hợp lệ ném ReminderValidationError và không gửi gì', async () => {
  const email = fakeChannel();
  const service = buildService({ channels: { email } });

  await assert.rejects(service.sendReminder(request({ email: 'sai' })), ReminderValidationError);
  assert.equal(email.calls.length, 0);
});

test('không ghi email/số điện thoại đầy đủ vào log', async () => {
  const lines = [];
  const logger = { info: (line) => lines.push(line), error: (line) => lines.push(line) };
  const service = createReminderService({
    channels: { email: fakeChannel(), sms: fakeChannel() },
    enabled: true,
    logger,
    now: () => NOW,
  });

  await service.sendReminder(request());

  assert.equal(lines.length, 2);
  for (const line of lines) {
    assert.ok(!line.includes('lan@example.com'));
    assert.ok(!line.includes('+84912345678'));
  }
});

test('kênh email gửi đúng nội dung qua transporter và báo lỗi khi bị từ chối', async () => {
  const sent = [];
  const transporter = {
    async sendMail(mail) {
      sent.push(mail);
      return { messageId: '<abc@spa>', rejected: [] };
    },
  };
  const channel = createEmailChannel({ transporter, from: 'Spa <no-reply@spa.vn>' });
  const content = { subject: 'S', text: 'T', html: '<p>H</p>' };

  assert.deepEqual(await channel.send({ to: 'lan@example.com', content }), { providerMessageId: '<abc@spa>' });
  assert.deepEqual(sent[0], { from: 'Spa <no-reply@spa.vn>', to: 'lan@example.com', subject: 'S', text: 'T', html: '<p>H</p>' });

  const rejecting = createEmailChannel({
    transporter: { sendMail: async () => ({ messageId: 'x', rejected: ['lan@example.com'] }) },
    from: 'a@b.vn',
  });
  await assert.rejects(rejecting.send({ to: 'lan@example.com', content }), /từ chối/);
});

test('kênh SMS thử nghiệm trả mã giả lập và chỉ ghi log đã che số', async () => {
  const lines = [];
  const channel = createSmsChannel({ provider: createSimulatedSmsProvider({ logger: { info: (l) => lines.push(l) } }) });

  const { providerMessageId } = await channel.send({ to: '+84912345678', content: { text: 'Nhắc lịch' } });

  assert.match(providerMessageId, /^sim-/);
  assert.equal(lines.length, 1);
  assert.ok(!lines[0].includes('+84912345678'));
});

test('mẫu email thoát HTML cho dữ liệu người dùng nhập', () => {
  const reminder = { customerName: '<script>alert(1)</script>', serviceName: 'A & B', startTime: new Date('2026-12-11T02:30:00Z') };

  const { html, text } = buildEmailContent(reminder, TEMPLATE_OPTIONS);

  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('A &amp; B'));
  assert.ok(text.includes('<script>alert(1)</script>'));
});

test('mẫu nội dung hiển thị giờ theo múi giờ Spa', () => {
  const reminder = { customerName: 'Lan', serviceName: 'Facial', startTime: new Date('2026-12-31T17:05:00Z') };

  assert.match(buildSmsContent(reminder, TEMPLATE_OPTIONS).text, /00:05, 01\/01\/2027/);
});

test('cấu hình: tắt dịch vụ thì không cần SMTP', () => {
  assert.deepEqual(loadReminderConfig({ REMINDERS_ENABLED: 'false', SMTP_HOST: 'smtp.test' }), {
    enabled: false,
    emailFrom: null,
    smtp: null,
  });
});

test('cấu hình: bật dịch vụ và đọc đủ thông tin SMTP', () => {
  const config = loadReminderConfig({
    REMINDERS_ENABLED: 'true',
    SMTP_HOST: 'smtp.test',
    SMTP_PORT: '587',
    SMTP_USER: 'u',
    SMTP_PASSWORD: 'p',
    EMAIL_FROM: 'Spa <no-reply@spa.vn>',
  });

  assert.deepEqual(config, {
    enabled: true,
    emailFrom: 'Spa <no-reply@spa.vn>',
    smtp: { host: 'smtp.test', port: 587, user: 'u', password: 'p' },
  });
});

test('cấu hình: bật dịch vụ nhưng chưa có SMTP_HOST thì chỉ bỏ kênh email', () => {
  assert.deepEqual(loadReminderConfig({ REMINDERS_ENABLED: 'true' }), { enabled: true, emailFrom: null, smtp: null });
});

test('cấu hình: báo lỗi rõ ràng khi SMTP_PORT hoặc EMAIL_FROM sai', () => {
  const base = { REMINDERS_ENABLED: 'true', SMTP_HOST: 'smtp.test', EMAIL_FROM: 'a@b.vn' };
  assert.throws(() => loadReminderConfig({ ...base, SMTP_PORT: 'abc' }), /SMTP_PORT/);
  assert.throws(() => loadReminderConfig({ ...base, SMTP_PORT: '' }), /SMTP_PORT/);
  assert.throws(() => loadReminderConfig({ ...base, SMTP_PORT: '587', EMAIL_FROM: '' }), /EMAIL_FROM/);
});
