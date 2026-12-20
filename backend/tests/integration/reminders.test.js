// QLDA-31 MySQL + loopback SMTP: booking via QLDA-30 queues jobs in nhaclich; the worker sends and records them.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { assertTestDatabase, loadTestConfig } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/config/database.js';
import { createTokens } from '../../src/utils/jwt.js';
import { createReminderWorker } from '../../src/modules/reminders/reminders.worker.js';
import { createEmailChannel, createSmtpTransporter } from '../../src/modules/reminders/reminders.channels.js';
import { startSmtp } from '../helpers/smtp.js';

const date = '2031-07-04';
let pool, api, tokens, smtp, email, customer, other, serviceId, now;
const quiet = { info() {}, error() {} };
const decode = m => Buffer.from(m.replace(/\r\n\.\./g, '\r\n.').replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString('utf8');
async function insert(sql, values) { return (await pool.execute(sql, values))[0].insertId; }
async function user(name, role) {
  return { user_id: await insert('INSERT INTO `user` (email,password_hash,ho_ten,role,trang_thai) VALUES (?,?,?,?,1)', [name + '@qlda31.test', 'unused', 'Khách ' + name, role]), role };
}
const book = (actor, time) => api.post('/api/appointments').set('Authorization', 'Bearer ' + tokens.sign(actor)).set('Idempotency-Key', randomUUID()).send({ serviceId, date, time }).expect(201);
const worker = (channels = { EMAIL: email }) => createReminderWorker({ pool, channels, logger: quiet, clock: () => now, maxAttempts: 2 });
// Messages about one appointment (code appears in every email), so tests do not depend on each other.
const mailsFor = code => smtp.messages.map(decode).filter(m => m.includes(code));
const jobs = async id => (await pool.execute('SELECT noi_dung, trang_thai, so_lan_thu, loi_gui, thoi_gian_gui FROM nhaclich WHERE lichhen_id=? ORDER BY thoi_gian_du_kien', [id]))[0];

before(async () => {
  const base = loadTestConfig();
  const config = { ...base, db: { ...base.db, database: 'web_spa_test_qlda31_' + randomBytes(5).toString('hex') } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  const [[active]] = await pool.query('SELECT DATABASE() AS name');
  assert.equal(active.name, config.db.database);
  const staff = await user('ktv', 'STAFF');
  customer = await user('an', 'CUSTOMER'); other = await user('binh', 'CUSTOMER');
  const category = await insert("INSERT INTO danhmuc (ten_danh_muc) VALUES ('QLDA31')", []);
  serviceId = await insert("INSERT INTO dichvu (danhmuc_id,ten_dich_vu,don_gia,thoi_luong) VALUES (?, 'Massage thư giãn', 300000, 60)", [category]);
  await pool.execute("INSERT INTO lichlamviec (nhanvien_id,ngay,gio_bat_dau,gio_ket_thuc) VALUES (?,?,'09:00:00','18:00:00')", [staff.user_id, date]);
  now = Date.parse('2031-07-02T10:00:00+07:00');
  api = request(createApp({ config, pool, mailer: { enabled: false }, appointmentClock: () => now }));
  tokens = createTokens(config);
  smtp = await startSmtp();
  email = createEmailChannel({ transporter: createSmtpTransporter({ host: '127.0.0.1', port: smtp.port }), from: 'spa@example.test' });
});
after(async () => { email?.close(); await smtp?.close(); await pool?.end(); });

test('confirmation is sent right after booking, the reminder only when due (24 h before)', async () => {
  const appointment = (await book(customer, '09:00')).body.data;
  const w = worker();
  assert.equal((await w.runOnce()).sent, 1);
  let rows = await jobs(appointment.id);
  assert.deepEqual(rows.map(r => [JSON.parse(r.noi_dung).kind, r.trang_thai]), [['BOOKING_CONFIRMATION', 'SENT'], ['APPOINTMENT_REMINDER', 'PENDING']]);
  assert.ok(rows[0].thoi_gian_gui);
  const confirmation = decode(smtp.messages.at(-1));
  assert.match(confirmation, /To: an@qlda31\.test/);
  for (const text of ['xác nhận bạn đã đặt lịch', appointment.code, 'Massage thư giãn', '09:00, 04/07/2031', 'Thời gian: 09:00 – 10:00', 'Kỹ thuật viên: Khách ktv']) assert.ok(confirmation.includes(text), text);

  now = Date.parse('2031-07-03T09:00:00+07:00'); // exactly 24 h before
  assert.equal((await w.runOnce()).sent, 1);
  rows = await jobs(appointment.id);
  assert.deepEqual(rows.map(r => r.trang_thai), ['SENT', 'SENT']);
  assert.ok(mailsFor(appointment.code).at(-1).includes('xin nhắc bạn có lịch hẹn dịch vụ "Massage thư giãn" vào lúc 09:00, 04/07/2031'));
  assert.equal(mailsFor(appointment.code).length, 2);
  assert.equal((await w.runOnce()).sent, 0); // nothing is sent twice
});

test('cancelling an appointment (QLDA-30) cancels its pending reminder; nothing is sent', async () => {
  now = Date.parse('2031-07-02T10:00:00+07:00');
  const appointment = (await book(other, '11:00')).body.data;
  await api.post(`/api/appointments/${appointment.id}/cancel`).set('Authorization', 'Bearer ' + tokens.sign(other)).send({}).expect(200);
  now = Date.parse('2031-07-03T12:00:00+07:00');
  await worker().runOnce();
  assert.equal(mailsFor(appointment.code).length, 0);
  assert.deepEqual((await jobs(appointment.id)).map(r => r.trang_thai), ['CANCELLED', 'CANCELLED']);
});

test('SMTP outage: retried on the next scan, FAILED after max attempts, the error code only', async () => {
  now = Date.parse('2031-07-02T10:00:00+07:00');
  const appointment = (await book(customer, '14:00')).body.data;
  const down = createEmailChannel({ transporter: createSmtpTransporter({ host: '127.0.0.1', port: 1 }), from: 'spa@example.test' });
  const w = worker({ EMAIL: down });
  await w.runOnce();
  let [confirmation] = await jobs(appointment.id);
  assert.deepEqual([confirmation.trang_thai, confirmation.so_lan_thu], ['PENDING', 1]);
  assert.match(confirmation.loi_gui, /^E[A-Z]+$/); // short nodemailer code only, never host or credentials
  await w.runOnce();
  [confirmation] = await jobs(appointment.id);
  assert.deepEqual([confirmation.trang_thai, confirmation.so_lan_thu, confirmation.thoi_gian_gui], ['FAILED', 2, null]);
  down.close();
});

test('two workers at once never send the same job twice (row lock SKIP LOCKED)', async () => {
  now = Date.parse('2031-07-02T10:00:00+07:00');
  const appointment = (await book(other, '16:00')).body.data;
  await Promise.all([worker().runOnce(), worker().runOnce()]);
  assert.equal(mailsFor(appointment.code).length, 1);
  assert.equal((await jobs(appointment.id))[0].trang_thai, 'SENT');
});

test('a channel that is not configured leaves the job PENDING for later', async () => {
  now = Date.parse('2031-07-02T10:00:00+07:00');
  const appointment = (await book(customer, '17:00')).body.data;
  assert.equal((await worker({}).runOnce()).skipped >= 1, true);
  assert.equal((await jobs(appointment.id))[0].trang_thai, 'PENDING');
});
