// QLDA-31 unit tests: templates, masking, config and worker decisions with an in-memory queue (no MySQL, no SMTP).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEmail, buildSms, formatAppointmentTime, loadReminderConfig } from '../../src/modules/reminders/index.js';
import { createReminderWorker } from '../../src/modules/reminders/reminders.worker.js';
import { maskEmail, maskPhone } from '../../src/modules/reminders/reminders.mask.js';

const appointment = { ma_lich_hen: 'LH-abc', trang_thai: 'BOOKED', ngay_gio_bat_dau: '2026-12-21 09:30:00', ngay_gio_ket_thuc: '2026-12-21 10:30:00',
  ten_hang_muc: 'Massage <thư giãn>', khach_ho_ten: 'Nguyễn An', nhanvien_ho_ten: 'KTV Lan' };
const job = { kind: 'APPOINTMENT_REMINDER', recipient: 'an@example.test', customerName: 'Nguyễn An', serviceName: 'Massage <thư giãn>', staffName: 'KTV Lan',
  appointmentCode: 'LH-abc', startAt: '2026-12-21 09:30:00', endAt: '2026-12-21 10:30:00' };

test('templates: reminder vs confirmation, Vietnam time as stored, HTML escaped', () => {
  assert.equal(formatAppointmentTime('2026-12-21 09:30:00'), '09:30, 21/12/2026');
  const reminder = buildEmail(job);
  assert.equal(reminder.subject, '[Mộc An Spa] Nhắc lịch hẹn lúc 09:30, 21/12/2026');
  for (const text of ['Xin chào Nguyễn An', 'xin nhắc bạn', 'Mã lịch hẹn: LH-abc', 'Thời gian: 09:30 – 10:30', 'Kỹ thuật viên: KTV Lan', 'trực tiếp tại Spa']) assert.ok(reminder.text.includes(text), text);
  assert.ok(reminder.html.includes('Massage &lt;thư giãn&gt;')); assert.equal(reminder.html.includes('<thư giãn>'), false);
  const confirmation = buildEmail({ ...job, kind: 'BOOKING_CONFIRMATION' });
  assert.equal(confirmation.subject, '[Mộc An Spa] Xác nhận đặt lịch LH-abc');
  assert.ok(confirmation.text.includes('xác nhận bạn đã đặt lịch'));
  assert.match(buildSms(job).text, /Nhắc lịch hẹn .* lúc 09:30, 21\/12\/2026/);
});

test('logs mask personal data', () => {
  assert.equal(maskEmail('an@example.test'), 'a***@example.test');
  assert.equal(maskPhone('0901234567'), '090****567');
  assert.equal(maskPhone('123'), '***');
});

test('config is off by default and validates numbers', () => {
  assert.deepEqual(loadReminderConfig({}), { enabled: false, pollIntervalSeconds: 60, maxAttempts: 3 });
  assert.deepEqual(loadReminderConfig({ REMINDERS_ENABLED: 'true', REMINDER_POLL_INTERVAL_SECONDS: '30', REMINDER_MAX_ATTEMPTS: '5' }), { enabled: true, pollIntervalSeconds: 30, maxAttempts: 5 });
  for (const env of [{ REMINDERS_ENABLED: 'yes' }, { REMINDER_POLL_INTERVAL_SECONDS: '1' }, { REMINDER_MAX_ATTEMPTS: '0' }]) assert.throws(() => loadReminderConfig(env), /nhắc lịch/);
});

/** Worker over an in-memory nhaclich queue; the pool only needs getConnection for runInTransaction. */
function setup({ jobs, send = async () => ({ providerMessageId: 'm1' }), now = Date.parse('2026-12-20T09:00:00+07:00') }) {
  const rows = new Map(jobs.map((j, i) => [i + 1, { nhaclich_id: i + 1, kenh_gui: 'EMAIL', nguoi_nhan: 'an@example.test', so_lan_thu: 0, trang_thai: 'PENDING',
    thoi_gian_du_kien: '2026-12-20 08:00:00', thoi_gian_gui: null, loi_gui: null, appointment, ...j }]));
  const sent = [], logs = [];
  const connection = { query: async () => {}, beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release() {} };
  const repository = {
    async findDueIds(_db, nowSql) { return [...rows.values()].filter(r => r.trang_thai === 'PENDING' && r.thoi_gian_du_kien <= nowSql).map(r => r.nhaclich_id); },
    async claim(_db, id) { const r = rows.get(id); return r.trang_thai === 'PENDING' ? { ...r } : null; },
    async markSent(_db, id, at) { Object.assign(rows.get(id), { trang_thai: 'SENT', thoi_gian_gui: at, loi_gui: null }); rows.get(id).so_lan_thu++; },
    async markAttemptFailed(_db, id, final, error) { const r = rows.get(id); r.so_lan_thu++; Object.assign(r, { trang_thai: final ? 'FAILED' : 'PENDING', loi_gui: error }); },
    async markCancelled(_db, id, reason) { Object.assign(rows.get(id), { trang_thai: 'CANCELLED', loi_gui: reason }); },
  };
  const worker = createReminderWorker({ pool: { getConnection: async () => connection }, repository, clock: () => now, maxAttempts: 2,
    logger: { info: m => logs.push(m), error: m => logs.push(m) },
    channels: { EMAIL: { async send(payload) { sent.push(payload); return send(payload); } } } });
  return { worker, rows, sent, logs };
}

test('worker sends due jobs once, with the appointment data, and marks them SENT', async () => {
  const f = setup({ jobs: [{ noi_dung: '{"kind":"BOOKING_CONFIRMATION"}' }, { noi_dung: '{"kind":"APPOINTMENT_REMINDER"}' }, { noi_dung: '{"kind":"APPOINTMENT_REMINDER"}', thoi_gian_du_kien: '2026-12-21 09:00:00' }] });
  assert.deepEqual(await f.worker.runOnce(), { sent: 2, failed: 0, cancelled: 0, skipped: 0 });
  assert.deepEqual(f.sent.map(s => [s.kind, s.recipient, s.appointmentCode, s.staffName]), [['BOOKING_CONFIRMATION', 'an@example.test', 'LH-abc', 'KTV Lan'], ['APPOINTMENT_REMINDER', 'an@example.test', 'LH-abc', 'KTV Lan']]);
  assert.deepEqual([...f.rows.values()].map(r => r.trang_thai), ['SENT', 'SENT', 'PENDING']);
  assert.equal(f.rows.get(1).thoi_gian_gui, '2026-12-20 09:00:00');
  assert.deepEqual(await f.worker.runOnce(), { sent: 0, failed: 0, cancelled: 0, skipped: 0 });
  assert.ok(f.logs.every(l => !l.includes('an@example.test')));
});

test('worker cancels jobs of cancelled or started appointments and rejects unknown content', async () => {
  const f = setup({ jobs: [
    { noi_dung: '{"kind":"APPOINTMENT_REMINDER"}', appointment: { ...appointment, trang_thai: 'CANCELLED' } },
    { noi_dung: '{"kind":"APPOINTMENT_REMINDER"}', appointment: { ...appointment, ngay_gio_bat_dau: '2026-12-20 08:30:00' } },
    { noi_dung: '{"kind":"BOOKING_CONFIRMATION"}', appointment: null },
    { noi_dung: 'not json' },
  ] });
  assert.deepEqual(await f.worker.runOnce(), { sent: 0, failed: 1, cancelled: 3, skipped: 0 });
  assert.deepEqual([...f.rows.values()].map(r => r.trang_thai), ['CANCELLED', 'CANCELLED', 'CANCELLED', 'FAILED']);
  assert.equal(f.rows.get(4).loi_gui, 'INVALID_JOB'); assert.equal(f.sent.length, 0);
});

test('a failed send is retried until maxAttempts, storing only a short error code', async () => {
  const f = setup({ jobs: [{ noi_dung: '{"kind":"APPOINTMENT_REMINDER"}' }], send: async () => { throw Object.assign(new Error('connect to smtp.secret.host as admin:pw failed'), { code: 'ECONNREFUSED' }); } });
  assert.equal((await f.worker.runOnce()).failed, 1);
  assert.deepEqual({ s: f.rows.get(1).trang_thai, n: f.rows.get(1).so_lan_thu, e: f.rows.get(1).loi_gui }, { s: 'PENDING', n: 1, e: 'ECONNREFUSED' });
  await f.worker.runOnce();
  assert.deepEqual({ s: f.rows.get(1).trang_thai, n: f.rows.get(1).so_lan_thu }, { s: 'FAILED', n: 2 });
  assert.equal((await f.worker.runOnce()).failed, 0);
  assert.ok(f.logs.every(l => !l.includes('secret') && !l.includes('an@example.test')));
});

test('concurrent scans share one run (no double send)', async () => {
  const f = setup({ jobs: [{ noi_dung: '{"kind":"APPOINTMENT_REMINDER"}' }] });
  const [a, b] = await Promise.all([f.worker.runOnce(), f.worker.runOnce()]);
  assert.equal(a, b); assert.equal(f.sent.length, 1);
});
