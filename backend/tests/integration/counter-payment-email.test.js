// QLDA-51 MySQL + loopback SMTP: counter payment status for staff/admin and the package confirmation email.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { assertTestDatabase, loadTestConfig } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/config/database.js';
import { createMailer } from '../../src/services/mail.service.js';
import { createTokens } from '../../src/utils/jwt.js';
import { startSmtp } from '../helpers/smtp.js';

let pool, api, tokens, smtp, mailer, staff, admin, customer, other, offer, service;
const auth = actor => 'Bearer ' + tokens.sign(actor);
async function insert(sql, values) { return (await pool.execute(sql, values))[0].insertId; }
async function user(name, role) {
  const id = await insert('INSERT INTO `user` (email,password_hash,ho_ten,role,trang_thai) VALUES (?,?,?,?,1)', [name + '@qlda51.test', 'unused', 'Khách ' + name, role]);
  return { user_id: id, role };
}
const sell = (customerId = customer.user_id) => api.post('/api/orders/packages').set('Authorization', auth(staff)).send({ customer_id: customerId, goi_id: offer }).expect(201);
const pay = (id, method = 'CASH', actor = staff) => api.post(`/api/orders/${id}/confirm-payment`).set('Authorization', auth(actor)).send({ phuong_thuc: method });
// Undo SMTP dot-stuffing, then quoted-printable (soft breaks + UTF-8 bytes) to search the text.
const decode = message => Buffer.from(message.replace(/\r\n\.\./g, '\r\n.').replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString('utf8');

before(async () => {
  const base = loadTestConfig();
  const config = { ...base, db: { ...base.db, database: 'web_spa_test_qlda51_' + randomBytes(5).toString('hex') } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  const [[active]] = await pool.query('SELECT DATABASE() AS name');
  assert.equal(active.name, config.db.database);
  [staff, admin, customer, other] = await Promise.all([user('staff', 'STAFF'), user('admin', 'ADMIN'), user('an', 'CUSTOMER'), user('binh', 'CUSTOMER')]);
  const category = await insert("INSERT INTO danhmuc (ten_danh_muc) VALUES ('QLDA51')", []);
  service = await insert("INSERT INTO dichvu (danhmuc_id,ten_dich_vu,don_gia,thoi_luong) VALUES (?, 'Massage', 300000, 60)", [category]);
  offer = await insert("INSERT INTO goilieutrinh (dichvu_id,ten_goi,so_buoi,don_gia,thoi_han_ngay) VALUES (?, 'Gói 5 buổi', 5, 1250000, 90)", [service]);
  smtp = await startSmtp();
  mailer = createMailer({ ...config, mailMode: 'smtp', smtp: { host: '127.0.0.1', port: smtp.port, from: 'spa@example.test' } });
  api = request(createApp({ config, pool, mailer }));
  tokens = createTokens(config);
});
after(async () => { await pool?.end(); mailer?.close(); await smtp?.close(); });

test('counter payment confirms the order, activates the package and emails the customer once', async () => {
  const order = (await sell()).body.data;
  assert.equal(order.trang_thai, 'PENDING');
  const before = smtp.messages.length;
  const paid = (await pay(order.donhang_id, 'TRANSFER').expect(200)).body.data;
  assert.equal(paid.trang_thai, 'CONFIRMED'); assert.equal(paid.email_xac_nhan, 'SENT');
  assert.equal(paid.thanh_toan.phuong_thuc, 'TRANSFER'); assert.ok(paid.chi_tiet[0].ngay_het_han);
  assert.equal(smtp.messages.length, before + 1);
  const mail = decode(smtp.messages.at(-1));
  assert.match(mail, /To: an@qlda51\.test/);
  for (const text of [order.ma_don_hang, 'Gói 5 buổi', '5 buổi × 60 phút', '1.250.000 đ', 'Chuyển khoản tại quầy', paid.thanh_toan.ma_thanh_toan]) assert.ok(mail.includes(text), text);
  // Paying twice is refused and sends nothing more.
  assert.equal((await pay(order.donhang_id).expect(409)).body.code, 'CONFLICT');
  assert.equal(smtp.messages.length, before + 1);
});

test('a failing mail server never rolls back the payment', async () => {
  const order = (await sell()).body.data;
  const broken = createMailer({ mailMode: 'smtp', smtp: { host: '127.0.0.1', port: 1, from: 'spa@example.test' } });
  const brokenApi = request(createApp({ config: { ...loadTestConfig(), db: undefined }, pool, mailer: broken }));
  const paid = (await brokenApi.post(`/api/orders/${order.donhang_id}/confirm-payment`).set('Authorization', auth(staff)).send({ phuong_thuc: 'CASH' }).expect(200)).body.data;
  broken.close();
  assert.equal(paid.email_xac_nhan, 'FAILED'); assert.equal(paid.trang_thai, 'CONFIRMED');
  const [[row]] = await pool.execute('SELECT d.trang_thai, COUNT(t.thanhtoan_id) AS n FROM donhang d LEFT JOIN thanhtoan t ON t.donhang_id=d.donhang_id WHERE d.donhang_id=? GROUP BY d.trang_thai', [order.donhang_id]);
  assert.deepEqual({ ...row, n: Number(row.n) }, { trang_thai: 'CONFIRMED', n: 1 });
});

test('single-service orders are paid without a package email', async () => {
  const id = await insert("INSERT INTO donhang (ma_don_hang,user_id,tong_tien) VALUES ('QLDA51-LE',?,300000)", [customer.user_id]);
  await pool.execute("INSERT INTO ct_donhang (donhang_id,dichvu_id,ten_hang_muc,don_gia,tong_so_buoi,thoi_luong) VALUES (?,?,'Massage',300000,1,60)", [id, service]);
  const before = smtp.messages.length;
  assert.equal((await pay(id).expect(200)).body.data.email_xac_nhan, 'NOT_APPLICABLE');
  assert.equal(smtp.messages.length, before);
});

test('staff and admin follow payment status across all orders; customers only see their own', async () => {
  const pending = (await sell(other.user_id)).body.data;
  for (const actor of [staff, admin]) {
    const list = (await api.get('/api/orders').query({ trang_thai: 'PENDING' }).set('Authorization', auth(actor)).expect('Cache-Control', 'no-store').expect(200)).body.data;
    assert.ok(list.items.length >= 1 && list.items.every(o => o.trang_thai === 'PENDING'));
    assert.ok(list.items.some(o => o.donhang_id === pending.donhang_id));
    const detail = (await api.get('/api/orders/' + pending.donhang_id).set('Authorization', auth(actor)).expect(200)).body.data;
    assert.equal(detail.khach_hang.email, 'binh@qlda51.test'); assert.equal(detail.thanh_toan, null);
  }
  const mine = (await api.get('/api/orders').query({ user_id: String(other.user_id) }).set('Authorization', auth(staff)).expect(200)).body.data;
  assert.ok(mine.items.every(o => o.user_id === other.user_id));
  const confirmed = (await api.get('/api/orders').query({ trang_thai: 'CONFIRMED' }).set('Authorization', auth(admin)).expect(200)).body.data;
  assert.ok(confirmed.items.length >= 3 && confirmed.items.every(o => o.trang_thai === 'CONFIRMED'));
  // Customer: no staff list, no access to someone else's order.
  await api.get('/api/orders').set('Authorization', auth(customer)).expect(403);
  await api.get('/api/orders/' + pending.donhang_id).set('Authorization', auth(customer)).expect(404);
  await api.get('/api/orders/' + pending.donhang_id).set('Authorization', auth(other)).expect(200);
  await api.get('/api/orders').query({ trang_thai: 'PAID' }).set('Authorization', auth(staff)).expect(400);
  await api.get('/api/orders').expect(401);
  // Recording a payment stays STAFF-only (unchanged from QLDA-21).
  await pay(pending.donhang_id, 'CASH', admin).expect(403);
  await pay(pending.donhang_id, 'CASH', customer).expect(403);
});
