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

const confirm = (actor, id, method) => api.post('/api/orders/' + id + '/confirm-payment')
  .set('Authorization', auth(actor)).send({ phuong_thuc: method });

test('staff records cash or transfer and activates a package for its purchased duration', async () => {
  for (const method of ['CASH', 'TRANSFER']) {
    const sale = await post(staff).expect(201);
    const id = sale.body.data.donhang_id;
    const response = await confirm(staff, id, method).expect('Cache-Control', 'no-store').expect(200);
    const paid = response.body.data;
    assert.equal(paid.trang_thai, 'CONFIRMED');
    assert.equal(paid.thanh_toan.phuong_thuc, method);
    assert.equal(paid.thanh_toan.nhanvien_id, staff.user_id);
    assert.equal(paid.thanh_toan.so_tien, sale.body.data.tong_tien);
    assert.equal(paid.ngay_xac_nhan, paid.thanh_toan.ngay_thanh_toan);
    assert.equal(paid.chi_tiet[0].ngay_kich_hoat, paid.ngay_xac_nhan);
    const [[term]] = await pool.execute(
      'SELECT TIMESTAMPDIFF(DAY, ngay_kich_hoat, ngay_het_han) AS days FROM ct_donhang WHERE donhang_id = ?',
      [id],
    );
    assert.equal(term.days, 90);
    const detail = await api.get('/api/orders/' + id).set('Authorization', auth(customer)).expect(200);
    assert.equal(detail.body.data.thanh_toan.ma_thanh_toan, paid.thanh_toan.ma_thanh_toan);
  }
});

test('confirmation rejects invalid inputs, unauthorized staff actions and closed orders', async () => {
  const sale = await post(staff).expect(201);
  const id = sale.body.data.donhang_id;
  const path = '/api/orders/' + id + '/confirm-payment';
  await api.post(path).send({ phuong_thuc: 'CASH' }).expect(401);
  await confirm(customer, id, 'CASH').expect(403);
  await confirm(admin, id, 'CASH').expect(403);
  const csrf = await api.post(path).set('Cookie', 'spa_access=' + tokens.sign(staff))
    .send({ phuong_thuc: 'CASH' }).expect(403);
  assert.match(csrf.body.code, /^CSRF_/);
  await api.post(path).set('Authorization', auth(staff)).send({ phuong_thuc: 'CASH', so_tien: 1 }).expect(400);
  await confirm(staff, id, 'ONLINE').expect(400);
  await confirm(staff, '1e0', 'CASH').expect(400);
  await confirm(staff, 2147483647, 'CASH').expect(404);
  await pool.execute("UPDATE donhang SET trang_thai = 'CANCELLED' WHERE donhang_id = ?", [id]);
  await confirm(staff, id, 'CASH').expect(409);
  const [[row]] = await pool.execute('SELECT COUNT(*) AS payments FROM thanhtoan WHERE donhang_id = ?', [id]);
  assert.equal(row.payments, 0);
});

test('parallel confirmations record exactly one payment for the order', async () => {
  const sale = await post(staff).expect(201);
  const id = sale.body.data.donhang_id;
  const results = await Promise.all([confirm(staff, id, 'CASH'), confirm(staff, id, 'CASH')]);
  assert.deepEqual(results.map(res => res.status).sort(), [200, 409]);
  const [[row]] = await pool.execute('SELECT COUNT(*) AS payments FROM thanhtoan WHERE donhang_id = ?', [id]);
  assert.equal(row.payments, 1);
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
