// Balanced assignment and leave on real MySQL.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { loadTestConfig, assertTestDatabase } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/config/database.js';
import { createTokens } from '../../src/utils/jwt.js';

const date = '2031-07-04';
let pool, api, tokens, admin, staff, customers, serviceId;

async function user(role, index) {
  const [row] = await pool.execute('INSERT INTO `user` (email,password_hash,ho_ten,role,trang_thai) VALUES (?,?,?,?,1)',
    [role.toLowerCase() + index + '@example.test', 'unused-test-hash', role + ' ' + index, role]);
  return { user_id: row.insertId, role };
}
const as = (who, call) => call.set('Authorization', 'Bearer ' + tokens.sign(who));
const book = (who, time) => as(who, api.post('/api/appointments')).set('Idempotency-Key', randomUUID()).send({ serviceId, date, time });
const shiftOf = async who => (await pool.execute('SELECT lichlamviec_id AS id, trang_thai AS active FROM lichlamviec WHERE nhanvien_id=?', [who.user_id]))[0][0];
const load = async () => (await pool.query(`SELECT u.user_id AS id, COUNT(l.lichhen_id) AS total FROM \`user\` u
  LEFT JOIN lichhen l ON l.nhanvien_id=u.user_id AND l.trang_thai='BOOKED' WHERE u.role='STAFF' GROUP BY u.user_id ORDER BY u.user_id`))[0].map(row => row.total);
const approve = plan => ({ replacements: plan.map(row => ({ appointment_id: row.id, staff_id: row.replacement.id })) });

before(async () => {
  const base = loadTestConfig();
  const config = { ...base, db: { ...base.db, database: 'web_spa_test_leave_' + randomBytes(5).toString('hex') } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  tokens = createTokens(config);
  api = request(createApp({ config, pool, mailer: { enabled: false }, appointmentClock: () => Date.parse('2031-07-03T08:00:00+07:00') }));
  admin = await user('ADMIN', 0);
  staff = [await user('STAFF', 1), await user('STAFF', 2), await user('STAFF', 3)];
  customers = await Promise.all(Array.from({ length: 12 }, (_, i) => user('CUSTOMER', i)));
  const [category] = await pool.execute("INSERT INTO danhmuc(ten_danh_muc) VALUES ('Leave test')");
  const [service] = await pool.execute("INSERT INTO dichvu(danhmuc_id,ten_dich_vu,don_gia,thoi_luong) VALUES (?, 'Dịch vụ thử', 250000, 60)", [category.insertId]);
  serviceId = service.insertId;
  await as(admin, api.post('/api/admin/shifts')).send({
    staff_ids: staff.map(s => s.user_id), from: date, to: date, weekdays: [5], starts: '09:00', ends: '18:00',
  }).expect(201);
});
after(async () => { await pool?.end(); });

test('bookings are shared between staff', async () => {
  for (const [index, time] of ['09:00', '10:00', '11:00'].entries()) await book(customers[index], time).expect(201);
  assert.deepEqual(await load(), [1, 1, 1]);
  const replies = await Promise.all([3, 4, 5].map(i => book(customers[i], '14:00')));
  assert.deepEqual(replies.map(r => r.status), [201, 201, 201]);
  assert.deepEqual(await load(), [2, 2, 2]);
  const { shifts } = (await as(admin, api.get(`/api/admin/shifts?from=${date}&to=${date}`)).expect(200)).body.data;
  assert.deepEqual(shifts.map(shift => shift.appointments.length), [2, 2, 2]);
  assert.equal(new Set(shifts.flatMap(shift => shift.appointments.map(item => item.customerName))).size, 6);
});

test('QLDA-23 staff see assigned visits, admin sees all, customers cannot access management', async () => {
  const query = '?from=' + date + '&to=' + date;
  const path = '/api/staff/appointments';
  const list = (actor, suffix = query) => as(actor, api.get(path + suffix));
  const shift = (await as(staff[0], api.get('/api/staff/shifts' + query)).expect(200)).body.data.shifts[0];
  assert.equal(shift.appointments[0].status, 'BOOKED');
  await api.get(path + query).expect(401);
  await list(customers[0]).expect(403);
  await list(staff[0], query + '&staff_id=' + staff[1].user_id).expect(400);
  await list(admin, '?from=2031-07-01&to=2031-08-01').expect(400);
  const mine = (await list(staff[0]).expect('Cache-Control', 'no-store').expect(200)).body.data;
  assert.equal(mine.length, 2);
  assert.ok(mine.every(item => item.staffId === staff[0].user_id));
  const all = (await list(admin, query + '&status=BOOKED').expect(200)).body.data;
  assert.equal(all.length, 6);
  const detail = '/' + mine[0].id;
  await list(staff[1], detail).expect(404);
  await list(customers[0], detail).expect(403);
  const visit = (await list(staff[0], detail).expect(200)).body.data;
  assert.equal(visit.paymentStatus, 'UNPAID');
  assert.equal(visit.packageId, null);
  assert.equal((await list(admin, query + '&orderId=' + visit.orderId).expect(200)).body.data.length, 1);
  assert.equal((await list(admin, query + '&status=NO_SHOW').expect(200)).body.data.length, 0);
});

test('leave is refused while nobody can take over, and changes nothing', async () => {
  const { id } = await shiftOf(staff[0]);
  const plan = (await as(admin, api.get(`/api/admin/shifts/${id}/leave`)).expect(200)).body.data.appointments;
  assert.deepEqual(plan.map(row => row.reason), [null, 'NO_STAFF']);
  const refused = await as(admin, api.post(`/api/admin/shifts/${id}/leave`)).send(approve(plan.slice(0, 1))).expect(409);
  assert.equal(refused.body.code, 'NO_REPLACEMENT');
  assert.deepEqual(await load(), [2, 2, 2]);
  assert.equal((await shiftOf(staff[0])).active, 1);
});

test('leave moves appointments at the same time and the customer sees the new name', async () => {
  // Free one 14:00 place so the remaining appointments fit.
  const [[row]] = await pool.execute("SELECT lichhen_id AS id FROM lichhen WHERE nhanvien_id=? AND ngay_gio_bat_dau=?", [staff[1].user_id, date + ' 14:00:00']);
  await pool.execute("UPDATE lichhen SET trang_thai='CANCELLED', ngay_huy=NOW() WHERE lichhen_id=?", [row.id]);
  const { id } = await shiftOf(staff[0]);
  const plan = (await as(admin, api.get(`/api/admin/shifts/${id}/leave`)).expect(200)).body.data.appointments;
  assert.equal(plan.length, 2);
  const done = await as(admin, api.post(`/api/admin/shifts/${id}/leave`)).send(approve(plan)).expect(200);
  assert.equal(done.body.data.moved, 2);
  assert.equal((await shiftOf(staff[0])).active, 0);
  assert.equal((await load())[0], 0);
  const own = async who => (await as(who, api.get(`/api/staff/shifts?from=${date}&to=${date}`)).expect(200)).body.data.shifts;
  assert.deepEqual(await own(staff[0]), []);
  for (const item of plan) {
    const cover = staff.find(who => who.user_id === item.replacement.id);
    assert.ok((await own(cover))[0].appointments.some(row => row.id === item.id && row.customerName === item.customerName));
  }
  const mine = (await as(customers[0], api.get('/api/appointments')).expect(200)).body.data.items[0];
  assert.equal(mine.startAt, date + 'T09:00:00+07:00');
  assert.equal(mine.staffName, plan.find(item => item.starts === '09:00').replacement.name);
});

test('a booking racing with leave never lands on the person who is off', async () => {
  // Only staff 3 is left to take over, and is already booked at 14:00.
  await pool.execute("UPDATE lichhen SET trang_thai='CANCELLED', ngay_huy=NOW() WHERE nhanvien_id=? AND ngay_gio_bat_dau=?", [staff[1].user_id, date + ' 14:00:00']);
  const { id } = await shiftOf(staff[1]);
  const plan = (await as(admin, api.get(`/api/admin/shifts/${id}/leave`)).expect(200)).body.data.appointments;
  const [leave, ...bookings] = await Promise.all([
    as(admin, api.post(`/api/admin/shifts/${id}/leave`)).send(approve(plan)),
    ...[6, 7].map(i => book(customers[i], '16:00')),
  ]);
  const [[left]] = await pool.execute("SELECT COUNT(*) AS total FROM lichhen WHERE nhanvien_id=? AND trang_thai='BOOKED'", [staff[1].user_id]);
  if (leave.status === 200) {
    assert.equal(left.total, 0);
    assert.deepEqual(bookings.map(r => r.status).sort(), [201, 409]);
  } else {
    assert.equal(leave.status, 409);
    assert.equal((await shiftOf(staff[1])).active, 1);
  }
  const [clashes] = await pool.query(`SELECT a.lichhen_id FROM lichhen a JOIN lichhen b ON a.nhanvien_id=b.nhanvien_id AND a.lichhen_id<b.lichhen_id
    AND a.ngay_gio_bat_dau<b.ngay_gio_ket_thuc AND a.ngay_gio_ket_thuc>b.ngay_gio_bat_dau WHERE a.trang_thai='BOOKED' AND b.trang_thai='BOOKED'`);
  assert.equal(clashes.length, 0);
});
