// QLDA-24 MySQL integration: which rows count, on which date, and who may read the report.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { assertTestDatabase, loadTestConfig } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/config/database.js';
import { createTokens } from '../../src/utils/jwt.js';

let pool, api, tokens, admin, staff, customer, service, offer, single;
let sequence = 0;
const auth = actor => 'Bearer ' + tokens.sign(actor);
const report = (from, to, actor = admin) => api.get('/api/admin/reports/summary').query({ from, to }).set('Authorization', auth(actor));
async function insert(sql, values = []) { return (await pool.execute(sql, values))[0].insertId; }
async function user(role) {
  return { user_id: await insert('INSERT INTO `user` (email,password_hash,ho_ten,role,trang_thai) VALUES (?,?,?,?,1)', [role + '@qlda24.test', 'unused', role, role]), role };
}
/** Returns the order line id. paidAt set => CONFIRMED order with one payment. */
async function order({ isPackage, createdAt, paidAt = null, cancelled = false, price }) {
  const code = 'R24-' + ++sequence;
  const id = await insert('INSERT INTO donhang (ma_don_hang,user_id,tong_tien,trang_thai,ngay_tao,ngay_xac_nhan) VALUES (?,?,?,?,?,?)',
    [code, customer.user_id, price, paidAt ? 'CONFIRMED' : cancelled ? 'CANCELLED' : 'PENDING', createdAt, paidAt]);
  const line = await insert('INSERT INTO ct_donhang (donhang_id,dichvu_id,goi_id,ten_hang_muc,don_gia,tong_so_buoi,thoi_luong,thoi_han_ngay) VALUES (?,?,?,?,?,?,60,?)',
    [id, service, isPackage ? offer : null, 'Hạng mục', price, isPackage ? 5 : 1, isPackage ? 90 : null]);
  if (paidAt) await insert("INSERT INTO thanhtoan (donhang_id,ma_thanh_toan,so_tien,phuong_thuc,nhanvien_id,ngay_thanh_toan) VALUES (?,?,?,'CASH',?,?)", [id, 'T' + code, price, staff.user_id, paidAt]);
  return line;
}
async function appointment(start, status, bookedAt = '2026-11-01 08:00:00') {
  const received = ['CHECKED_IN', 'IN_SERVICE', 'COMPLETED'].includes(status), done = status === 'COMPLETED';
  await insert(`INSERT INTO lichhen (ma_lich_hen,ctdh_id,nhanvien_id,ngay_gio_bat_dau,ngay_gio_ket_thuc,trang_thai,ngay_tao,ngay_tiep_nhan,ngay_bat_dau_thuc_te,ngay_hoan_thanh,nguoi_xac_nhan_id,ngay_huy)
    VALUES (?,?,?,?,DATE_ADD(?, INTERVAL 10 MINUTE),?,?,?,?,?,?,?)`,
  ['L24-' + ++sequence, single, staff.user_id, start, start, status, bookedAt, received ? start : null,
    done || status === 'IN_SERVICE' ? start : null, done ? start : null, done ? staff.user_id : null, status === 'CANCELLED' ? bookedAt : null]);
}

before(async () => {
  const base = loadTestConfig();
  const config = { ...base, db: { ...base.db, database: 'web_spa_test_qlda24_' + randomBytes(5).toString('hex') } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  tokens = createTokens(config);
  api = request(createApp({ config, pool, mailer: { enabled: false } }));
  [admin, staff, customer] = [await user('ADMIN'), await user('STAFF'), await user('CUSTOMER')];
  const category = await insert("INSERT INTO danhmuc (ten_danh_muc) VALUES ('QLDA24')");
  service = await insert("INSERT INTO dichvu (danhmuc_id,ten_dich_vu,don_gia,thoi_luong) VALUES (?, 'Massage', 300000, 60)", [category]);
  offer = await insert("INSERT INTO goilieutrinh (dichvu_id,ten_goi,so_buoi,don_gia,thoi_han_ngay) VALUES (?, 'Gói 5 buổi', 5, 1250000, 90)", [service]);

  // Single-service order, paid in December.
  single = await order({ isPackage: false, createdAt: '2026-12-02 09:00:00', paidAt: '2026-12-02 10:00:00', price: '300000.00' });
  await order({ isPackage: true, createdAt: '2026-12-01 00:00:00', paidAt: '2026-12-01 09:00:00', price: '1250000.00' });
  await order({ isPackage: true, createdAt: '2026-12-31 23:59:59', paidAt: '2027-01-02 09:00:00', price: '2000000.50' }); // paid next month
  await order({ isPackage: true, createdAt: '2026-11-30 23:59:59', paidAt: '2026-12-08 09:00:00', price: '1000000.25' }); // created last month
  await order({ isPackage: true, createdAt: '2026-12-09 09:00:00', price: '1250000.00' });
  await order({ isPackage: true, createdAt: '2026-12-10 09:00:00', cancelled: true, price: '1250000.00' });
  await order({ isPackage: false, createdAt: '2026-12-29 09:00:00', price: '300000.00' });

  for (const [start, status] of [['2026-12-01 00:00:00', 'COMPLETED'], ['2026-12-03 09:00:00', 'COMPLETED'], ['2026-12-08 09:00:00', 'CANCELLED'],
    ['2026-12-08 10:00:00', 'NO_SHOW'], ['2026-12-09 09:00:00', 'BOOKED'], ['2026-12-09 10:00:00', 'CHECKED_IN'], ['2026-12-31 23:30:00', 'IN_SERVICE'],
    ['2026-11-30 23:30:00', 'COMPLETED'], ['2027-01-01 00:00:00', 'BOOKED']]) await appointment(start, status);
  await appointment('2027-01-05 09:00:00', 'BOOKED', '2026-12-15 08:00:00'); // booked in December for January
});
after(async () => { await pool?.end(); });

test('December: visits by visit date; paid orders on the payment day, unpaid ones on the creation day', async () => {
  const { body } = await report('2026-12-01', '2026-12-31').expect('Cache-Control', 'no-store').expect(200);
  assert.deepEqual(body.data.totals, {
    appointments: { total: 7, completed: 2, cancelled: 1, noShow: 1, open: 3 },
    orders: { total: 6, paid: 3, cancelled: 1, package: { total: 4, paid: 2 } },
    revenue: { total: '2550000.25', service: '300000.00', package: '2250000.25' },
  });
  assert.deepEqual(body.data.weeks.map(w => [w.from, w.to, w.appointments.total, w.orders.total, w.orders.paid, w.revenue.total]), [
    ['2026-12-01', '2026-12-06', 2, 2, 2, '1550000.00'], ['2026-12-07', '2026-12-13', 4, 3, 1, '1000000.25'],
    ['2026-12-14', '2026-12-20', 0, 0, 0, '0.00'], ['2026-12-21', '2026-12-27', 0, 0, 0, '0.00'], ['2026-12-28', '2026-12-31', 1, 1, 0, '0.00'],
  ]);
  assert.deepEqual(body.data.topServices, [
    { name: 'Gói 5 buổi', usageCount: 0, orderCount: 2, revenue: '2250000.25' },
    { name: 'Massage', usageCount: 2, orderCount: 1, revenue: '300000.00' },
  ]);
});

test('January owns the later payment; an empty period is all zeros', async () => {
  const january = (await report('2027-01-01', '2027-01-31').expect(200)).body.data.totals;
  assert.deepEqual([january.orders.total, january.orders.paid, january.revenue.total, january.appointments.total], [1, 1, '2000000.50', 2]);
  const empty = (await report('2030-01-01', '2030-01-01').expect(200)).body.data;
  assert.deepEqual([empty.weeks.length, empty.totals.appointments.total, empty.totals.orders.total, empty.totals.revenue.total, empty.topServices], [1, 0, 0, '0.00', []]);
});

test('only ADMIN may read the report; invalid ranges are 400', async () => {
  await api.get('/api/admin/reports/summary').query({ from: '2026-12-01', to: '2026-12-31' }).expect(401);
  for (const actor of [staff, customer]) await report('2026-12-01', '2026-12-31', actor).expect(403);
  for (const [from, to] of [['2026-12-31', '2026-12-01'], ['2026-02-30', '2026-03-01'], [undefined, '2026-12-01']]) {
    assert.equal((await report(from, to).expect(400)).body.code, 'VALIDATION_ERROR');
  }
  await report('2028-01-01', '2028-12-31').expect(200); // 366 days
  assert.equal((await report('2026-01-01', '2027-01-02').expect(400)).body.code, 'REPORT_RANGE_TOO_LARGE');
});
