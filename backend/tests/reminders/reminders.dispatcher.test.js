'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createReminderService, createReminderDispatcher } = require('../../src/modules/reminders');
const { loadDispatcherConfig } = require('../../src/modules/reminders/reminders.config');

const NOW = new Date('2026-12-10T00:00:00Z');
const silentLogger = { info() {}, error() {} };

function appointment(overrides = {}) {
  return {
    appointmentId: 1,
    customerName: 'Lan',
    serviceName: 'Facial',
    startTime: '2026-12-10T10:00:00+07:00',
    email: 'lan@example.com',
    phone: '0912345678',
    sentChannels: [],
    ...overrides,
  };
}

function fakeChannel(behavior = async () => ({ providerMessageId: 'id' })) {
  const calls = [];
  return {
    calls,
    async send(message) {
      calls.push(message);
      return behavior(message);
    },
  };
}

/** Repository trong bộ nhớ: lưu kết quả và cập nhật sentChannels như CSDL thật sẽ làm. */
function memoryRepository(appointments) {
  const recorded = [];
  return {
    recorded,
    queries: [],
    async findDueAppointments(range) {
      this.queries.push(range);
      return appointments;
    },
    async recordResults(appointmentId, results) {
      recorded.push({ appointmentId, results });
      const target = appointments.find((a) => a.appointmentId === appointmentId);
      for (const result of results) {
        if (result.status === 'sent') target.sentChannels.push(result.channel);
      }
    },
  };
}

function buildDispatcher({ appointments, channels, enabled = true, repository = memoryRepository(appointments) }) {
  const reminderService = createReminderService({ channels, enabled, logger: silentLogger, now: () => NOW });
  const dispatcher = createReminderDispatcher({
    reminderService,
    repository,
    leadMinutes: 1440,
    pollIntervalSeconds: 60,
    logger: silentLogger,
    now: () => NOW,
  });
  return { dispatcher, repository };
}

test('quét lịch hẹn trong khoảng [now, now + lead] và gửi nhắc qua cả hai kênh', async () => {
  const email = fakeChannel();
  const sms = fakeChannel();
  const { dispatcher, repository } = buildDispatcher({ appointments: [appointment()], channels: { email, sms } });

  const summary = await dispatcher.runOnce();

  assert.deepEqual(summary, { processed: 1, sent: 2, failed: 0 });
  assert.equal(repository.queries[0].from.getTime(), NOW.getTime());
  assert.equal(repository.queries[0].to.getTime(), NOW.getTime() + 1440 * 60_000);
  assert.equal(repository.recorded[0].appointmentId, 1);
  assert.equal(repository.recorded[0].results.length, 2);
});

test('không gửi lại lượt sau cho kênh đã thành công, chỉ thử lại kênh lỗi', async () => {
  let emailAttempts = 0;
  const email = fakeChannel(async () => {
    emailAttempts += 1;
    if (emailAttempts === 1) throw new Error('SMTP timeout');
    return { providerMessageId: 'ok' };
  });
  const sms = fakeChannel();
  const { dispatcher } = buildDispatcher({ appointments: [appointment()], channels: { email, sms } });

  assert.deepEqual(await dispatcher.runOnce(), { processed: 1, sent: 1, failed: 1 });
  assert.deepEqual(await dispatcher.runOnce(), { processed: 1, sent: 1, failed: 0 });
  assert.deepEqual(await dispatcher.runOnce(), { processed: 0, sent: 0, failed: 0 });

  assert.equal(email.calls.length, 2);
  assert.equal(sms.calls.length, 1);
});

test('chỉ nhắc kênh có thông tin liên hệ', async () => {
  const email = fakeChannel();
  const sms = fakeChannel();
  const { dispatcher } = buildDispatcher({ appointments: [appointment({ phone: undefined })], channels: { email, sms } });

  await dispatcher.runOnce();

  assert.equal(email.calls.length, 1);
  assert.equal(sms.calls.length, 0);
});

test('lịch hẹn lỗi dữ liệu không chặn các lịch hẹn khác', async () => {
  const email = fakeChannel();
  const { dispatcher } = buildDispatcher({
    appointments: [appointment({ appointmentId: 1, email: 'sai', phone: undefined }), appointment({ appointmentId: 2, phone: undefined })],
    channels: { email },
  });

  const summary = await dispatcher.runOnce();

  assert.deepEqual(summary, { processed: 2, sent: 1, failed: 1 });
  assert.equal(email.calls.length, 1);
});

test('kênh chưa cấu hình không được lưu là đã gửi để còn thử lại sau', async () => {
  const sms = fakeChannel();
  const { dispatcher, repository } = buildDispatcher({ appointments: [appointment()], channels: { sms } });

  await dispatcher.runOnce();

  assert.deepEqual(repository.recorded[0].results.map((r) => r.channel), ['sms']);
});

test('lỗi lưu kết quả của một lịch hẹn không chặn lịch hẹn khác', async () => {
  const sms = fakeChannel();
  const appointments = [appointment({ appointmentId: 1 }), appointment({ appointmentId: 2 })];
  const repository = memoryRepository(appointments);
  const originalRecord = repository.recordResults.bind(repository);
  repository.recordResults = async (id, results) => {
    if (id === 1) throw new Error('DB lỗi');
    return originalRecord(id, results);
  };
  const { dispatcher } = buildDispatcher({ appointments, channels: { sms }, repository });

  const summary = await dispatcher.runOnce();

  assert.equal(summary.processed, 2);
  assert.equal(summary.failed, 1);
  assert.equal(repository.recorded.length, 1);
});

test('lỗi truy vấn lịch hẹn không làm sập tác vụ và lượt sau vẫn chạy', async () => {
  let calls = 0;
  const repository = {
    async findDueAppointments() {
      calls += 1;
      if (calls === 1) throw new Error('mất kết nối DB');
      return [];
    },
    async recordResults() {},
  };
  const { dispatcher } = buildDispatcher({ channels: {}, repository });

  assert.deepEqual(await dispatcher.runOnce(), { processed: 0, sent: 0, failed: 0 });
  assert.deepEqual(await dispatcher.runOnce(), { processed: 0, sent: 0, failed: 0 });
  assert.equal(calls, 2);
});

test('dịch vụ tắt thì không truy vấn và không gửi', async () => {
  const sms = fakeChannel();
  const { dispatcher, repository } = buildDispatcher({ appointments: [appointment()], channels: { sms }, enabled: false });

  assert.equal(await dispatcher.runOnce(), null);
  assert.equal(repository.queries.length, 0);
  assert.equal(sms.calls.length, 0);
});

test('không chạy chồng lượt quét khi lượt trước chưa xong', async () => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const sms = fakeChannel(async () => {
    await gate;
    return { providerMessageId: 'id' };
  });
  const { dispatcher } = buildDispatcher({ appointments: [appointment({ email: undefined })], channels: { sms } });

  const first = dispatcher.runOnce();
  assert.equal(await dispatcher.runOnce(), null);
  release();
  assert.deepEqual(await first, { processed: 1, sent: 1, failed: 0 });
});

test('start chạy ngay một lượt và stop dừng bộ hẹn giờ', async () => {
  const sms = fakeChannel();
  const { dispatcher, repository } = buildDispatcher({ appointments: [appointment({ email: undefined })], channels: { sms } });

  dispatcher.start();
  dispatcher.start(); // gọi lặp không tạo thêm bộ hẹn giờ
  await new Promise((resolve) => setImmediate(resolve));
  dispatcher.stop();

  assert.equal(repository.queries.length, 1);
  assert.equal(sms.calls.length, 1);
});

test('cấu hình tác vụ: giá trị mặc định, tùy chỉnh và báo lỗi giá trị sai', () => {
  assert.deepEqual(loadDispatcherConfig({}), { leadMinutes: 1440, pollIntervalSeconds: 60 });
  assert.deepEqual(loadDispatcherConfig({ REMINDER_LEAD_MINUTES: '120', REMINDER_POLL_INTERVAL_SECONDS: '30' }), {
    leadMinutes: 120,
    pollIntervalSeconds: 30,
  });
  assert.throws(() => loadDispatcherConfig({ REMINDER_LEAD_MINUTES: '0' }), /REMINDER_LEAD_MINUTES/);
  assert.throws(() => loadDispatcherConfig({ REMINDER_POLL_INTERVAL_SECONDS: 'abc' }), /REMINDER_POLL_INTERVAL_SECONDS/);
});
