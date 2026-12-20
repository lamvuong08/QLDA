import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { loadTestConfig, assertTestDatabase } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/config/database.js';
import { createTokens } from '../../src/utils/jwt.js';

const path = '/api/orders';
const day = '2031-07-04';
let pool, api, tokens, customer, other, empty, staff, pending, paid, foreign;

const bearer = user => 'Bearer ' + tokens.sign(user);
const getAs = (user, endpoint) => api.get(endpoint).set('Authorization', bearer(user));

async function insertUser(role, name) {
  const [result] = await pool.execute(
    'INSERT INTO `user` (email, password_hash, ho_ten, role) VALUES (?, ?, ?, ?)',
    [name + '@example.test', 'unused-test-hash', name, role],
  );
  return { user_id: result.insertId, role };
}

async function insertOrder(user, code, time, confirmed = null) {
  const [result] = await pool.execute(
    'INSERT INTO donhang (ma_don_hang, user_id, tong_tien, ngay_tao, trang_thai, ngay_xac_nhan) VALUES (?, ?, 250000, ?, ?, ?)',
    [code, user.user_id, day + ' ' + time, confirmed ? 'CONFIRMED' : 'PENDING', confirmed],
  );
  return result.insertId;
}

before(async () => {
  const base = loadTestConfig();
  const database = 'web_spa_test_qlda32_' + randomBytes(5).toString('hex');
  const config = { ...base, db: { ...base.db, database } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  const [[active]] = await pool.query('SELECT DATABASE() AS name');
  assert.equal(active.name, database);

  customer = await insertUser('CUSTOMER', 'customer-one');
  other = await insertUser('CUSTOMER', 'customer-two');
  empty = await insertUser('CUSTOMER', 'customer-empty');
  staff = await insertUser('STAFF', 'staff');
  pending = await insertOrder(customer, 'DH-Q32-P', '08:00:00');
  const confirmed = day + ' 10:00:00';
  paid = await insertOrder(customer, 'DH-Q32-C', '09:00:00', confirmed);
  foreign = await insertOrder(other, 'DH-Q32-OTHER', '11:00:00');

  const [category] = await pool.execute("INSERT INTO danhmuc (ten_danh_muc) VALUES ('Orders test')");
  const [service] = await pool.execute(
    "INSERT INTO dichvu (danhmuc_id, ten_dich_vu, don_gia, thoi_luong) VALUES (?, 'Massage', 300000, 60)",
    [category.insertId],
  );
  await pool.execute(
    "INSERT INTO ct_donhang (donhang_id, dichvu_id, ten_hang_muc, don_gia, tong_so_buoi, thoi_luong) VALUES (?, ?, 'Massage', 250000, 1, 60)",
    [paid, service.insertId],
  );
  await pool.execute(
    "INSERT INTO thanhtoan (donhang_id, ma_thanh_toan, so_tien, phuong_thuc, nhanvien_id, ngay_thanh_toan) VALUES (?, 'TT-Q32', 250000, 'CASH', ?, ?)",
    [paid, staff.user_id, confirmed],
  );
  api = request(createApp({ config, pool, mailer: { enabled: false } }));
  tokens = createTokens(config);
});

after(async () => { await pool?.end(); });

test('history returns only the current customer orders, newest first, with correct pagination and filters', async () => {
  const first = await getAs(customer, path + '/my').query({ limit: 1 }).expect(200);
  const page = first.body.data;
  assert.deepEqual([page.page, page.limit, page.total], [1, 1, 2]);
  assert.deepEqual(page.items.map(order => order.donhang_id), [paid]);
  assert.equal(page.items[0].thanh_toan, undefined);
  const second = await getAs(customer, path + '/my').query({ page: 2, limit: 1 }).expect(200);
  assert.deepEqual(second.body.data.items.map(order => order.donhang_id), [pending]);
  const filtered = await getAs(customer, path + '/my').query({ trang_thai: 'CONFIRMED', tu_ngay: day, den_ngay: day }).expect(200);
  assert.deepEqual(filtered.body.data.items.map(order => order.donhang_id), [paid]);
  const earlier = await getAs(customer, path + '/my').query({ den_ngay: '2031-07-03' }).expect(200);
  assert.equal(earlier.body.data.total, 0);
  const none = await getAs(empty, path + '/my').expect(200);
  assert.deepEqual(none.body.data, { page: 1, limit: 10, total: 0, items: [] });
});

test('detail returns price snapshot and payment only to the owner', async () => {
  const detail = await getAs(customer, path + '/' + paid).expect('Cache-Control', 'no-store').expect(200);
  const order = detail.body.data;
  assert.equal(order.trang_thai, 'CONFIRMED');
  assert.equal(order.ngay_tao, day + ' 09:00:00');
  assert.equal(order.chi_tiet[0].don_gia, '250000.00');
  assert.equal(order.thanh_toan.so_tien, '250000.00');
  assert.equal(order.thanh_toan.phuong_thuc, 'CASH');
  const unpaid = await api.get(path + '/' + pending).set('Cookie', 'spa_access=' + tokens.sign(customer)).expect(200);
  assert.equal(unpaid.body.data.thanh_toan, null);
  const hidden = await getAs(customer, path + '/' + foreign).expect(404);
  const missing = await getAs(customer, path + '/2147483647').expect(404);
  assert.deepEqual(hidden.body, missing.body);
});

test('authentication, role restrictions and invalid queries are enforced at the HTTP boundary', async () => {
  await api.get(path + '/my').expect(401);
  await getAs(staff, path + '/my').expect(403);
  // QLDA-51: the counter (STAFF/ADMIN) reads any order to follow its payment status.
  await getAs(staff, path + '/' + paid).expect(200);
  for (const query of ['?user_id=2', '?page=1&page=2', '?limit=51', '?tu_ngay=2031-02-30', '?tu_ngay=2031-07-05&den_ngay=' + day]) {
    const result = await getAs(customer, path + '/my' + query).expect(400);
    assert.equal(result.body.code, 'VALIDATION_ERROR');
  }
  await getAs(customer, path + '/1e0').expect(400);
  await api.post(path).set('Authorization', bearer(customer)).send({}).expect(404);
  await api.get('/api/docs/orders.openapi.yaml').expect(200);
});
