import assert from 'node:assert/strict';
import { test, before, after } from 'node:test';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { assertTestDatabase, loadTestConfig } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/config/database.js';
import { createTokens } from '../../src/utils/jwt.js';
import { toSql, fromLocal } from '../../src/modules/appointments/appointment-time.js';

const date = toSql(Date.now() + 86400000).slice(0, 10);
let now, pool, api, admin, staff, other, customer, service, offer;
const at = time => { now = fromLocal(date, time + ':00'); };
const query = async (sql, params = []) => (await pool.execute(sql, params))[0];
const auth = (user, call) => call.set('Authorization', user.token);
const patch = (actor, id, status, extra = {}) =>
  auth(actor, api.patch('/api/staff/appointments/' + id + '/status')).send({ status, ...extra });
const getOrder = async id => (await auth(customer, api.get('/api/orders/' + id)).expect(200)).body.data;
const pay = id => auth(staff, api.post('/api/orders/' + id + '/confirm-payment')).send({ phuong_thuc: 'CASH' });
const book = async time => {
  const appointment = (await auth(customer, api.post('/api/appointments')).set('Idempotency-Key', randomUUID())
    .send({ serviceId: service, date, time }).expect(201)).body.data;
  return (await auth(staff, api.get('/api/staff/appointments/' + appointment.id)).expect(200)).body.data;
};
const buy = async () => (await auth(staff, api.post('/api/orders/packages'))
  .send({ customer_id: customer.id, goi_id: offer }).expect(201)).body.data;
const start = (order, key = randomUUID(), actor = staff, extra = {}) =>
  auth(actor, api.post('/api/staff/orders/' + order.donhang_id + '/sessions'))
    .set('Idempotency-Key', key).send({ lineId: order.chi_tiet[0].ctdh_id, ...extra });
const complete = (order, id, actor = staff) =>
  auth(actor, api.post('/api/staff/orders/' + order.donhang_id + '/sessions/' + id + '/complete')).send({});

before(async () => {
  const base = loadTestConfig();
  const config = { ...base, rateLimits: { ...base.rateLimits, appointmentWrites: 100 }, db: { ...base.db, database: 'web_spa_test_qlda23_' + randomUUID().slice(0, 8) } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  const tokens = createTokens(config);
  const user = async role => {
    const { insertId: id } = await query('INSERT INTO user (email,password_hash,ho_ten,role,trang_thai) VALUES (?,?,?,?,1)',
      [randomUUID() + '@example.test', 'unused', role, role]);
    return { id, token: 'Bearer ' + tokens.sign({ user_id: id, role }) };
  };
  admin = await user('ADMIN');
  staff = await user('STAFF');
  other = await user('STAFF');
  customer = await user('CUSTOMER');
  const category = await query("INSERT INTO danhmuc (ten_danh_muc) VALUES ('QLDA23')");
  service = (await query("INSERT INTO dichvu (danhmuc_id,ten_dich_vu,don_gia,thoi_luong) VALUES (?, 'Massage',100000,30)", [category.insertId])).insertId;
  offer = (await query("INSERT INTO goilieutrinh (dichvu_id,ten_goi,so_buoi,don_gia,thoi_han_ngay) VALUES (?, 'Spa',2,180000,30)", [service])).insertId;
  await query("INSERT INTO lichlamviec (nhanvien_id,ngay,gio_bat_dau,gio_ket_thuc) VALUES (?,?,'08:00','18:00')", [staff.id, date]);
  api = request(createApp({ pool, config, appointmentClock: () => now, mailer: { enabled: false } }));
});
after(async () => pool?.end());

test('single service: role, assignment, payment, ordered transitions and repeat completion', async () => {
  at('08:00');
  const { id, orderId } = await book('09:00');
  await patch(customer, id, 'CHECKED_IN').expect(403);
  await patch(other, id, 'CHECKED_IN').expect(404);
  await patch(staff, id, 'COMPLETED').expect(409);
  await patch(staff, id, 'CHECKED_IN', { staffId: other.id }).expect(400);
  await patch(admin, id, 'CHECKED_IN').expect(200);
  at('09:00');
  assert.equal((await patch(staff, id, 'IN_SERVICE').expect(409)).body.code, 'PAYMENT_REQUIRED');
  await pay(orderId).expect(200);
  await patch(staff, id, 'CANCELLED', { reason: 'test' }).expect(409);
  await patch(staff, id, 'IN_SERVICE').expect(200);
  await patch(staff, id, 'CANCELLED', { reason: 'test' }).expect(409);
  at('09:30');
  await patch(admin, id, 'COMPLETED').expect(200);
  const done = (await patch(staff, id, 'COMPLETED').expect(200)).body.data;
  assert.deepEqual([done.status, done.completedBy], ['COMPLETED', admin.id]);
  await patch(staff, id, 'IN_SERVICE').expect(409);
});

test('cancellation rolls back on reminder failure, frees time, no-show requires elapsed slot', async () => {
  at('08:00');
  const { id, orderId } = await book('10:00');
  const cancel = () => patch(staff, id, 'CANCELLED', { reason: 'Khách báo bận' });
  await patch(staff, id, 'CANCELLED').expect(400);
  await pool.query("CREATE TRIGGER fail23 BEFORE UPDATE ON nhaclich FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test'");
  try { await cancel().expect(500); } finally { await pool.query('DROP TRIGGER fail23'); }
  assert.equal((await getOrder(orderId)).trang_thai, 'PENDING');
  assert.equal((await query('SELECT trang_thai FROM lichhen WHERE lichhen_id=?', [id]))[0].trang_thai, 'BOOKED');
  await cancel().expect(200);
  await cancel().expect(200);
  assert.equal((await getOrder(orderId)).trang_thai, 'CANCELLED');
  assert.deepEqual((await query('SELECT trang_thai FROM nhaclich WHERE lichhen_id=?', [id])).map(x => x.trang_thai), ['CANCELLED', 'CANCELLED']);
  const retry = await book('10:00');
  await patch(staff, retry.id, 'NO_SHOW').expect(409);
  at('10:30');
  await patch(staff, retry.id, 'NO_SHOW').expect(200);
});

test('paid package: concurrent start, replay, completion counted once, no overuse', async () => {
  at('11:00');
  const order = await buy();
  await start(order).expect(409);
  await pay(order.donhang_id).expect(200);
  await start(order, randomUUID(), customer).expect(403);
  await start(order, randomUUID(), staff, { staffId: other.id }).expect(403);
  await start(order, randomUUID(), admin).expect(400);
  const key = randomUUID();
  const pair = await Promise.all([start(order, key), start(order, key)]);
  assert.deepEqual(pair.map(r => r.status).sort(), [200, 201]);
  const { id } = pair[0].body.data;
  assert.equal(pair[1].body.data.id, id);
  await start(order).expect(409);
  await complete(order, id, other).expect(404);
  await complete({ donhang_id: order.donhang_id + 100 }, id).expect(404);
  at('11:30');
  await Promise.all([complete(order, id).expect(200), complete(order, id, admin).expect(200)]);
  const [line] = (await getOrder(order.donhang_id)).chi_tiet;
  assert.deepEqual([line.so_buoi_da_dung, line.so_buoi_con_lai], [1, 1]);
  const race = await Promise.all([start(order), start(order)]);
  assert.deepEqual(race.map(r => r.status).sort(), [201, 409]);
  at('12:00');
  await complete(order, race.find(r => r.status === 201).body.data.id).expect(200);
  assert.equal((await start(order).expect(409)).body.code, 'PACKAGE_EXHAUSTED');
});

test('package shift, overlaps, cancellation without losing paid order, expiry', async () => {
  at('12:00');
  const order = await buy();
  await pay(order.donhang_id).expect(200);
  const visit = await book('13:00');
  at('13:00');
  await start(order).expect(409);
  await patch(staff, visit.id, 'CANCELLED', { reason: 'test' }).expect(200);
  const { insertId } = await query(`INSERT INTO lichhen (ma_lich_hen,ctdh_id,nhanvien_id,ngay_gio_bat_dau,ngay_gio_ket_thuc)
    VALUES ('LH-23',?,?,?,?)`, [order.chi_tiet[0].ctdh_id, staff.id, date + ' 14:00:00', date + ' 14:30:00']);
  await patch(staff, insertId, 'CANCELLED', { reason: 'Đổi ngày' }).expect(200);
  const updated = await getOrder(order.donhang_id);
  assert.equal(updated.trang_thai, 'CONFIRMED');
  assert.equal(updated.chi_tiet[0].so_buoi_con_lai, 2);
  at('17:45');
  await start(order).expect(409);
  now += 40 * 86400000;
  assert.equal((await start(order).expect(409)).body.code, 'PACKAGE_INACTIVE');
});

test('package order cancellation requires counter access and serializes with payment', async () => {
  const cancel = (id, actor = staff) => auth(actor, api.post('/api/orders/' + id + '/cancel')).send({ ly_do_huy: 'Khách đổi ý' });
  const order = await buy();
  await cancel(order.donhang_id, customer).expect(403);
  await cancel(order.donhang_id).expect(200);
  await cancel(order.donhang_id, admin).expect(200);
  await pay(order.donhang_id).expect(409);
  const second = await buy();
  const pair = await Promise.all([pay(second.donhang_id), cancel(second.donhang_id, admin)]);
  assert.deepEqual(pair.map(r => r.status).sort(), [200, 409]);
  const afterRace = await getOrder(second.donhang_id);
  assert.equal(afterRace.trang_thai, pair[0].status === 200 ? 'CONFIRMED' : 'CANCELLED');
  assert.equal(Boolean(afterRace.thanh_toan), pair[0].status === 200);
  at('08:00');
  const single = await book('15:00');
  await cancel(single.orderId).expect(404);
});
