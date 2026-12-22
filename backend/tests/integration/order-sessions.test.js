// QLDA-52 MySQL integration: used/booked/remaining sessions from lichhen, counter order search and customer lookup.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { assertTestDatabase, loadTestConfig } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/config/database.js';
import { createTokens } from '../../src/utils/jwt.js';

let pool, api, tokens, staff, admin, an, binh, locked, offer, service, packageOrder, lineId;
const auth = actor => 'Bearer ' + tokens.sign(actor);
const get = (actor, path) => api.get('/api/orders' + path).set('Authorization', auth(actor));
async function insert(sql, values = []) { return (await pool.execute(sql, values))[0].insertId; }
async function user(name, fullName, role, active = 1) {
  const phone = '09' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
  return { user_id: await insert('INSERT INTO `user` (email,password_hash,ho_ten,sdt,role,trang_thai) VALUES (?,?,?,?,?,?)',
    [name + '@qlda52.test', 'unused', fullName, phone, role, active]), role, phone };
}
// One appointment of the package line in the given state, satisfying the V3 lichhen CHECK constraints.
let slot = 0;
async function appointment(status, itemId = lineId) {
  slot++;
  const start = `2031-07-${String(slot).padStart(2, '0')} 09:00:00`, end = `2031-07-${String(slot).padStart(2, '0')} 10:00:00`;
  const started = ['IN_SERVICE', 'COMPLETED'].includes(status);
  return insert(`INSERT INTO lichhen (ma_lich_hen, ctdh_id, nhanvien_id, ngay_gio_bat_dau, ngay_gio_ket_thuc, trang_thai,
      ngay_tiep_nhan, ngay_bat_dau_thuc_te, ngay_hoan_thanh, nguoi_xac_nhan_id, ngay_huy) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  ['LH52-' + slot, itemId, staff.user_id, start, end, status,
    ['CHECKED_IN', 'IN_SERVICE', 'COMPLETED'].includes(status) ? start : null, started ? start : null,
    status === 'COMPLETED' ? end : null, status === 'COMPLETED' ? staff.user_id : null, status === 'CANCELLED' ? start : null]);
}

before(async () => {
  const base = loadTestConfig();
  const config = { ...base, db: { ...base.db, database: 'web_spa_test_qlda52_' + randomBytes(5).toString('hex') } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  const [[active]] = await pool.query('SELECT DATABASE() AS name');
  assert.equal(active.name, config.db.database);
  staff = await user('staff', 'KTV Lan', 'STAFF'); admin = await user('admin', 'Quản trị', 'ADMIN');
  an = await user('an', 'Nguyễn Văn An', 'CUSTOMER'); binh = await user('binh', 'Trần Thị Bình', 'CUSTOMER');
  locked = await user('khoa', 'Khách Bị Khóa', 'CUSTOMER', 0);
  const category = await insert("INSERT INTO danhmuc (ten_danh_muc) VALUES ('QLDA52')");
  service = await insert("INSERT INTO dichvu (danhmuc_id,ten_dich_vu,don_gia,thoi_luong) VALUES (?, 'Massage thư giãn', 300000, 60)", [category]);
  offer = await insert("INSERT INTO goilieutrinh (dichvu_id,ten_goi,so_buoi,don_gia,thoi_han_ngay) VALUES (?, 'Gói 6 buổi', 6, 1500000, 90)", [service]);
  tokens = createTokens(config);
  api = request(createApp({ config, pool, mailer: { enabled: false } }));
  packageOrder = (await api.post('/api/orders/packages').set('Authorization', auth(staff)).send({ customer_id: an.user_id, goi_id: offer }).expect(201)).body.data;
  lineId = packageOrder.chi_tiet[0].ctdh_id;
  await api.post(`/api/orders/${packageOrder.donhang_id}/confirm-payment`).set('Authorization', auth(staff)).send({ phuong_thuc: 'CASH' }).expect(200);
});
after(async () => { await pool?.end(); });

test('sessions: a new package has 0 used and all remaining', async () => {
  const [item] = (await get(an, '/' + packageOrder.donhang_id).expect(200)).body.data.chi_tiet;
  assert.deepEqual([item.tong_so_buoi, item.so_buoi_da_dung, item.so_buoi_da_dat, item.so_buoi_con_lai], [6, 0, 0, 6]);
  assert.equal(item.ten_dich_vu, 'Massage thư giãn');
  assert.ok(item.ngay_kich_hoat && item.ngay_het_han);
});

test('sessions: COMPLETED counts as used, upcoming as booked, CANCELLED/NO_SHOW are not counted', async () => {
  for (const status of ['COMPLETED', 'COMPLETED', 'CHECKED_IN', 'IN_SERVICE', 'CANCELLED', 'NO_SHOW']) await appointment(status);
  const bookedId = await appointment('BOOKED');
  for (const actor of [an, staff, admin]) {
    const [item] = (await get(actor, '/' + packageOrder.donhang_id).expect(200)).body.data.chi_tiet;
    assert.deepEqual([item.so_buoi_da_dung, item.so_buoi_da_dat, item.so_buoi_con_lai], [2, 3, 1]);
  }
  await pool.execute("UPDATE lichhen SET trang_thai='CANCELLED', ngay_huy=ngay_gio_bat_dau WHERE lichhen_id=?", [bookedId]);
  const mine = (await get(an, '/my').expect(200)).body.data.items.find(o => o.donhang_id === packageOrder.donhang_id);
  assert.deepEqual([mine.chi_tiet[0].so_buoi_da_dung, mine.chi_tiet[0].so_buoi_da_dat, mine.chi_tiet[0].so_buoi_con_lai], [2, 2, 2]);
  await get(binh, '/' + packageOrder.donhang_id).expect(404);
});

test('counter list searches by order code, customer name, email and phone; LIKE wildcards are literal', async () => {
  const other = (await api.post('/api/orders/packages').set('Authorization', auth(staff)).send({ customer_id: binh.user_id, goi_id: offer }).expect(201)).body.data;
  const ids = async search => (await get(staff, '/?' + new URLSearchParams({ search })).expect(200)).body.data.items.map(o => o.donhang_id);
  assert.deepEqual(await ids(packageOrder.ma_don_hang), [packageOrder.donhang_id]);
  assert.deepEqual(await ids('Bình'), [other.donhang_id]);
  assert.deepEqual(await ids('an@qlda52'), [packageOrder.donhang_id]);
  assert.deepEqual(await ids(an.phone), [packageOrder.donhang_id]);
  assert.deepEqual(await ids('%'), []);
  const page = (await get(admin, '/?' + new URLSearchParams({
    search: 'qlda52.test', trang_thai: 'PENDING', user_id: binh.user_id, tu_ngay: '2000-01-01', den_ngay: '2099-12-31', page: 1, limit: 1,
  })).expect(200)).body.data;
  assert.deepEqual([page.page, page.limit, page.total, page.items[0].donhang_id], [1, 1, 1, other.donhang_id]);
  await get(staff, '/?search=' + 'x'.repeat(101)).expect(400);
});

test('customer lookup for the counter: active CUSTOMER accounts only, staff/admin only', async () => {
  const all = (await get(staff, '/customers').expect('Cache-Control', 'no-store').expect(200)).body.data;
  assert.deepEqual(all.map(c => c.ho_ten), ['Nguyễn Văn An', 'Trần Thị Bình']);
  assert.deepEqual(Object.keys(all[0]).sort(), ['email', 'ho_ten', 'sdt', 'user_id']);
  for (const search of ['Bình', 'binh@', binh.phone]) {
    const result = await get(admin, '/customers?' + new URLSearchParams({ search })).expect(200);
    assert.deepEqual(result.body.data.map(c => c.user_id), [binh.user_id]);
  }
  assert.deepEqual((await get(staff, '/customers?search=Khóa').expect(200)).body.data, []);
  assert.deepEqual((await get(staff, '/customers?search=staff@').expect(200)).body.data, []);
  assert.equal((await get(staff, '/customers?limit=1').expect(200)).body.data.length, 1);
  await get(an, '/customers').expect(403);
  await api.get('/api/orders/customers').expect(401);
  await get(staff, '/customers?role=ADMIN').expect(400);
  assert.equal(locked.role, 'CUSTOMER');
});

test('a service-only booking of the same customer and service does not consume the package', async () => {
  const bookingId = await insert("INSERT INTO donhang (ma_don_hang, user_id, tong_tien) VALUES ('DH-B-QLDA52-TEST', ?, 300000)", [an.user_id]);
  const singleLineId = await insert(
    "INSERT INTO ct_donhang (donhang_id,dichvu_id,ten_hang_muc,don_gia,tong_so_buoi,thoi_luong) VALUES (?,?,'Massage',300000,1,60)",
    [bookingId, service],
  );
  await appointment('COMPLETED', singleLineId);
  const detail = (await get(an, '/' + packageOrder.donhang_id).expect(200)).body.data.chi_tiet[0];
  assert.deepEqual([detail.so_buoi_da_dung, detail.so_buoi_da_dat, detail.so_buoi_con_lai], [2, 2, 2]);
  for (const search of ['DH-B-QLDA52-TEST', `dh-b-${String(bookingId).padStart(6, '0')}`]) {
    const result = await get(staff, '/?' + new URLSearchParams({ search })).expect(200);
    assert.deepEqual(result.body.data.items.map(order => order.donhang_id), [bookingId]);
  }
});
