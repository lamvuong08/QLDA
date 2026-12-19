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
const dayBefore = Date.parse('2031-07-03T08:00:00+07:00');
const origin = 'http://localhost:5173';
let config, pool, api, tokens, serviceId, categoryId, staff, customers, now;

async function user(role, index, active = 1) {
  const [row] = await pool.execute('INSERT INTO `user` (email,password_hash,ho_ten,role,trang_thai) VALUES (?,?,?,?,?)',
    [role.toLowerCase() + index + '@example.test', 'unused-test-hash', role + ' ' + index, role, active]);
  return { user_id: row.insertId, role };
}

function auth(user) {
  return 'Bearer ' + tokens.sign(user);
}
function create(user, time, key = randomUUID(), server = api, extra = {}) {
  return server.post('/api/appointments').set('Authorization', auth(user)).set('Idempotency-Key', key)
    .send({ serviceId, date, time, ...extra });
}
function cancel(user, id, reason) {
  return api.post('/api/appointments/' + id + '/cancel').set('Authorization', auth(user)).send(reason ? { reason } : {});
}
function slots(reqDate = date, id = serviceId) {
  return api.get('/api/services/' + id + '/available-slots').query({ date: reqDate });
}
async function counts() {
  const [[row]] = await pool.query(`SELECT
    (SELECT COUNT(*) FROM donhang) AS orders,
    (SELECT COUNT(*) FROM ct_donhang) AS lineCount,
    (SELECT COUNT(*) FROM lichhen) AS appointments,
    (SELECT COUNT(*) FROM nhaclich) AS jobs,
    (SELECT COUNT(*) FROM thanhtoan) AS payments`);
  return row;
}

before(async () => {
  const base = loadTestConfig();
  config = { ...base, corsOrigin: origin, db: { ...base.db, database: 'web_spa_test_qlda30_' + randomBytes(5).toString('hex') } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  const [[active]] = await pool.query('SELECT DATABASE() AS name');
  assert.equal(active.name, config.db.database);
  now = dayBefore;
  tokens = createTokens(config);
  api = request(createApp({ config, pool, mailer: { enabled: false }, appointmentClock: () => now }));
  staff = await Promise.all([user('STAFF', 1), user('STAFF', 2), user('STAFF', 3, 0)]);
  customers = await Promise.all(Array.from({ length: 12 }, (_, i) => user('CUSTOMER', i)));
  const [category] = await pool.execute("INSERT INTO danhmuc(ten_danh_muc) VALUES ('Appointment test')");
  categoryId = category.insertId;
  const [service] = await pool.execute("INSERT INTO dichvu(danhmuc_id,ten_dich_vu,don_gia,thoi_luong) VALUES (?, 'Dịch vụ thử', 250000, 60)", [categoryId]);
  serviceId = service.insertId;
  for (const item of [staff[0], staff[2]]) {
    await pool.execute("INSERT INTO lichlamviec (nhanvien_id,ngay,gio_bat_dau,gio_ket_thuc) VALUES (?,?,'09:15:00','18:00:00')", [item.user_id, date]);
  }
});
after(async () => { await pool?.end(); });

test('available slots span full shifts on a UTC+7 half-hour grid and ignore locked staff', async () => {
  const res = await slots().expect(200);
  assert.equal(res.body.data.price, '250000.00');
  assert.equal(res.body.data.durationMinutes, 60);
  assert.equal(res.body.data.slots[0].time, '09:30');
  assert.deepEqual(res.body.data.slots.at(-1), {
    time: '17:00', startAt: date + 'T17:00:00+07:00', endAt: date + 'T18:00:00+07:00',
  });
  await slots('2031-02-30').expect(400);
  await slots('2031-07-02').expect(400);
  await slots(date, 2147483647).expect(404);
  await slots('2031-07-05').expect(200).expect(res => assert.deepEqual(res.body.data.slots, []));
  await pool.execute('UPDATE danhmuc SET trang_thai=0 WHERE danhmuc_id=?', [categoryId]);
  try {
    await slots().expect(404);
    await create(customers[0], '09:30').expect(404);
  } finally {
    await pool.execute('UPDATE danhmuc SET trang_thai=1 WHERE danhmuc_id=?', [categoryId]);
  }
  await create(customers[0], '09:00').expect(409);
  await create(customers[0], '17:30').expect(409);
  await create(customers[0], '09:40').expect(400);
  await create(customers[0], '09:30', randomUUID(), api, { price: 1, user_id: customers[1].user_id }).expect(400);
  await create(staff[0], '09:30').expect(403);
  await api.get('/api/appointments').expect(401);
});

test('one free staff member accepts one overlapping request, adjacency remains possible', async () => {
  const replies = await Promise.all([
    create(customers[0], '09:30'),
    create(customers[1], '10:00'),
    create(customers[2], '10:00'),
  ]);
  assert.deepEqual(replies.map(r => r.status).sort(), [201, 409, 409]);
  const [winner] = replies.filter(r => r.status === 201);
  const next = winner.body.data.endAt.slice(11, 16);
  await create(customers[3], next).expect(201);
  assert.deepEqual(await counts(), { orders: 2, lineCount: 2, appointments: 2, jobs: 4, payments: 0 });
  const [[row]] = await pool.execute(`
    SELECT l.trang_thai AS appointment, o.trang_thai AS \`order\`, o.tong_tien AS total,
      c.don_gia AS price, c.thoi_luong AS duration, c.goi_id AS package
    FROM lichhen l JOIN ct_donhang c ON c.ctdh_id=l.ctdh_id
    JOIN donhang o ON o.donhang_id=c.donhang_id WHERE l.lichhen_id=?
  `, [winner.body.data.id]);
  assert.deepEqual(row, { appointment: 'BOOKED', order: 'PENDING', total: '250000.00', price: '250000.00', duration: 60, package: null });
  const result = await slots().expect(200);
  assert.ok(!result.body.data.slots.some(slot => slot.startAt === winner.body.data.startAt));
});

test('multiple STAFF cap capacity, including simultaneous bookings for one customer', async () => {
  await pool.execute("INSERT INTO lichlamviec (nhanvien_id,ngay,gio_bat_dau,gio_ket_thuc) VALUES (?,?,'12:00:00','16:00:00')", [staff[1].user_id, date]);
  const replies = await Promise.all([4, 5, 6, 7].map(i => create(customers[i], '12:00')));
  assert.deepEqual(replies.map(r => r.status).sort(), [201, 201, 409, 409]);
  assert.equal(new Set(replies.filter(r => r.status === 201).map(r => r.body.data.staffName)).size, 2);
  const same = await Promise.all([create(customers[8], '13:00'), create(customers[8], '13:30')]);
  assert.deepEqual(same.map(r => r.status).sort(), [201, 409]);
  assert.equal(same.find(r => r.status === 409).body.code, 'CUSTOMER_SCHEDULE_CONFLICT');
});

test('retry key works across concurrent requests and only one pair of email jobs is stored', async () => {
  const key = randomUUID();
  now = Date.parse(date + 'T08:00:00+07:00');
  try {
    const replies = await Promise.all([create(customers[9], '15:00', key), create(customers[9], '15:00', key)]);
    assert.deepEqual(replies.map(r => r.status).sort(), [200, 201]);
    const first = replies.find(r => r.status === 201).body.data;
    assert.equal(replies[0].body.data.id, replies[1].body.data.id);
    assert.equal(first.paymentStatus, 'UNPAID');
    const conflict = await create(customers[9], '15:30', key).expect(409);
    assert.equal(conflict.body.code, 'IDEMPOTENCY_KEY_CONFLICT');
    const [jobs] = await pool.execute('SELECT noi_dung, thoi_gian_du_kien FROM nhaclich WHERE lichhen_id=? ORDER BY thoi_gian_du_kien', [first.id]);
    assert.deepEqual(jobs.map(job => JSON.parse(job.noi_dung).kind), ['BOOKING_CONFIRMATION', 'APPOINTMENT_REMINDER']);
    assert.equal(jobs[1].thoi_gian_du_kien, date + ' 08:00:00');
  } finally { now = dayBefore; }
});

test('ownership, exact two-hour cancellation, unpaid order cancellation and slot release', async () => {
  const booking = (await create(customers[10], '16:00').expect(201)).body.data;
  const query = '/api/appointments/' + booking.id;
  await slots().expect(200).expect(result => assert.ok(!result.body.data.slots.some(slot => slot.time === '16:00')));
  await api.get(query).set('Authorization', auth(customers[11])).expect(404);
  await cancel(customers[11], booking.id).expect(404);
  await api.get('/api/appointments').set('Authorization', auth(customers[11])).expect(200)
    .expect(res => assert.equal(res.body.data.items.length, 0));
  now = Date.parse(date + 'T14:00:00+07:00');
  try {
    await api.get(query).set('Authorization', auth(customers[10])).expect(200)
      .expect(res => assert.equal(res.body.data.cancellationAllowed, true));
    const res = await cancel(customers[10], booking.id, 'Đổi kế hoạch').expect(200);
    assert.equal(res.body.data.orderStatus, 'CANCELLED');
    assert.equal(res.body.data.status, 'CANCELLED');
    const repeated = await cancel(customers[10], booking.id, 'Lý do khác').expect(200);
    assert.equal(repeated.body.data.cancellationReason, 'Đổi kế hoạch');
    const [jobs] = await pool.execute('SELECT trang_thai FROM nhaclich WHERE lichhen_id=?', [booking.id]);
    assert.deepEqual(jobs.map(job => job.trang_thai), ['CANCELLED', 'CANCELLED']);
    await slots().expect(200).expect(result => assert.ok(result.body.data.slots.some(slot => slot.time === '16:00')));
    await create(customers[11], '16:00').expect(201);
  } finally { now = dayBefore; }
});

test('under two hours or paid orders cannot be cancelled by the customer', async () => {
  const booking = (await create(customers[10], '17:00').expect(201)).body.data;
  now = Date.parse(date + 'T15:00:00.001+07:00');
  try {
    await cancel(customers[10], booking.id).expect(409);
    now = dayBefore;
    await pool.execute(`
      INSERT INTO thanhtoan (donhang_id, ma_thanh_toan, so_tien, phuong_thuc, nhanvien_id)
      SELECT donhang_id, 'QLDA30-PAID', tong_tien, 'CASH', ? FROM donhang WHERE ma_don_hang=?
    `, [staff[0].user_id, booking.orderCode]);
    await cancel(customers[10], booking.id).expect(409);
    await api.get('/api/appointments/' + booking.id).set('Authorization', auth(customers[10])).expect(200)
      .expect(res => {
        assert.equal(res.body.data.status, 'BOOKED');
        assert.equal(res.body.data.paymentStatus, 'PAID');
        assert.equal(res.body.data.cancellationAllowed, false);
      });
  } finally { now = dayBefore; }
});

test('rejects invalid CSRF and rolls back the order and line when appointment insertion fails', async () => {
  await api.post('/api/appointments').set('Origin', origin).set('X-Auth-Mode', 'cookie')
    .set('Cookie', 'spa_access=' + tokens.sign(customers[11]))
    .set('Idempotency-Key', randomUUID()).send({ serviceId, date, time: '14:00' }).expect(403);
  const before = await counts();
  const sabotagedPool = {
    execute: pool.execute.bind(pool),
    async getConnection() {
      const connection = await pool.getConnection();
      const execute = connection.execute.bind(connection);
      return {
        query: connection.query.bind(connection),
        beginTransaction: connection.beginTransaction.bind(connection),
        commit: connection.commit.bind(connection),
        rollback: connection.rollback.bind(connection),
        release: connection.release.bind(connection),
        execute(sql, params) {
          if (sql.includes('INSERT INTO lichhen')) throw new Error('Injected test failure');
          return execute(sql, params);
        },
      };
    },
  };
  const apiWithFailure = request(createApp({ config, pool: sabotagedPool, mailer: { enabled: false }, appointmentClock: () => now }));
  const key = randomUUID();
  await create(customers[11], '14:00', key, apiWithFailure).expect(500)
    .expect(res => assert.equal(res.body.code, 'INTERNAL_ERROR'));
  assert.deepEqual(await counts(), before);
  await create(customers[11], '14:00', key).expect(201);
});
