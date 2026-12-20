import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { loadTestConfig, assertTestDatabase } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/config/database.js';
import { createTokens } from '../../src/utils/jwt.js';

const endpoint = '/api/orders/packages';
let pool, api, tokens, staff, customer, locked, admin, category, service, offer;

async function insert(sql, values) {
  const [result] = await pool.execute(sql, values);
  return result.insertId;
}

async function user(name, role, active = 1) {
  const id = await insert(
    'INSERT INTO `user` (email, password_hash, ho_ten, role, trang_thai) VALUES (?, ?, ?, ?, ?)',
    [name + '@example.test', 'unused-test-hash', name, role, active],
  );
  return { user_id: id, role };
}

const auth = actor => 'Bearer ' + tokens.sign(actor);
const order = () => ({ customer_id: customer.user_id, goi_id: offer });
const post = (actor, input = order()) => api.post(endpoint).set('Authorization', auth(actor)).send(input);
const counts = async () => (await pool.query(`SELECT
  (SELECT COUNT(*) FROM donhang) AS orders,
  (SELECT COUNT(*) FROM ct_donhang) AS items,
  (SELECT COUNT(*) FROM thanhtoan) AS payments`))[0][0];

before(async () => {
  const base = loadTestConfig();
  const database = 'web_spa_test_qlda20_' + randomBytes(5).toString('hex');
  const config = { ...base, db: { ...base.db, database } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  const [[active]] = await pool.query('SELECT DATABASE() AS name');
  assert.equal(active.name, database);
  staff = await user('staff', 'STAFF');
  customer = await user('customer', 'CUSTOMER');
  locked = await user('locked', 'CUSTOMER', 0);
  admin = await user('admin', 'ADMIN');
  category = await insert("INSERT INTO danhmuc (ten_danh_muc) VALUES ('Orders test')");
  service = await insert("INSERT INTO dichvu (danhmuc_id, ten_dich_vu, don_gia, thoi_luong) VALUES (?, 'Massage', 300000, 60)", [category]);
  offer = await insert("INSERT INTO goilieutrinh (dichvu_id, ten_goi, so_buoi, don_gia, thoi_han_ngay) VALUES (?, 'Goi 5 buoi', 5, 1250000, 90)", [service]);
  api = request(createApp({ config, pool, mailer: { enabled: false } }));
  tokens = createTokens(config);
});

after(async () => { await pool?.end(); });

test('staff creates one pending package order with a price snapshot; the customer can read it', async () => {
  const resp = await post(staff, { ...order(), ghi_chu: '  Tai quay  ' }).expect('Cache-Control', 'no-store').expect(201);
  const saved = resp.body.data;
  const [item] = saved.chi_tiet;
  assert.equal(saved.user_id, customer.user_id);
  assert.equal(saved.trang_thai, 'PENDING');
  assert.equal(saved.ngay_xac_nhan, null);
  assert.equal(saved.thanh_toan, null);
  assert.equal(saved.ghi_chu, 'Tai quay');
  assert.equal(saved.chi_tiet.length, 1);
  assert.equal(saved.tong_tien, '1250000.00');
  assert.deepEqual(
    [item.goi_id, item.dichvu_id, item.don_gia, item.tong_so_buoi, item.thoi_luong, item.thoi_han_ngay],
    [offer, service, '1250000.00', 5, 60, 90],
  );
  assert.equal(item.ngay_kich_hoat, null);
  assert.equal(item.ngay_het_han, null);
  await pool.execute('UPDATE goilieutrinh SET don_gia = 1400000 WHERE goi_id = ?', [offer]);
  const detail = await api.get('/api/orders/' + saved.donhang_id).set('Authorization', auth(customer)).expect(200);
  assert.equal(detail.body.data.tong_tien, '1250000.00');
  assert.equal(detail.body.data.chi_tiet[0].don_gia, '1250000.00');
  assert.deepEqual(await counts(), { orders: 1, items: 1, payments: 0 });
});

test('rejects unauthorized roles, cookie writes without CSRF and client-supplied pricing', async () => {
  const before = await counts();
  await api.post(endpoint).send(order()).expect(401);
  await post(customer).expect(403);
  await post(admin).expect(403);
  const csrf = await api.post(endpoint).set('Cookie', 'spa_access=' + tokens.sign(staff))
    .send(order()).expect(403);
  assert.match(csrf.body.code, /^CSRF_/);
  await post(staff, { ...order(), tong_tien: 1 }).expect(400);
  await post(staff, { ...order(), goi_id: '1' }).expect(400);
  assert.deepEqual(await counts(), before);
});

test('rejects unavailable customers and packages without inserting any rows', async () => {
  const before = await counts();
  await post(staff, { ...order(), customer_id: locked.user_id }).expect(404);
  await post(staff, { ...order(), customer_id: staff.user_id }).expect(404);
  await post(staff, { ...order(), goi_id: 2147483647 }).expect(404);

  await pool.execute('UPDATE goilieutrinh SET trang_thai = 0 WHERE goi_id = ?', [offer]);
  await post(staff).expect(404);
  await pool.execute('UPDATE goilieutrinh SET trang_thai = 1 WHERE goi_id = ?', [offer]);
  await pool.execute('UPDATE dichvu SET trang_thai = 0 WHERE dichvu_id = ?', [service]);
  await post(staff).expect(404);
  await pool.execute('UPDATE dichvu SET trang_thai = 1 WHERE dichvu_id = ?', [service]);
  await pool.execute('UPDATE danhmuc SET trang_thai = 0 WHERE danhmuc_id = ?', [category]);
  await post(staff).expect(404);

  assert.deepEqual(await counts(), before);
});
