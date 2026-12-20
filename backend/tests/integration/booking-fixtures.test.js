import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes, randomUUID } from 'node:crypto';
import { loadTestConfig } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createPool } from '../../src/config/database.js';
import { createAppointmentsService } from '../../src/modules/appointments/appointments.service.js';
import { fromLocal, minute } from '../../src/modules/appointments/appointment-time.js';

const userTable = '`user`';

test('QLDA-92 seed is isolated and repeatable, and supports booking and cancellation on V3', async () => {
  const base = loadTestConfig();
  const schema = 'web_spa_test_qlda92_' + randomBytes(5).toString('hex');
  const config = { ...base, mailMode: 'disabled', db: { ...base.db, database: schema } };
  const password = randomBytes(16).toString('hex');
  const options = { booking: true, password };
  await assert.rejects(runDatabaseCommand({ ...config, db: { ...config.db, database: 'web_spa_v3' } }, 'seed', options), /DB chính/);
  await assert.rejects(runDatabaseCommand({ ...config, nodeEnv: 'production' }, 'seed', options), /seed --test --booking/);
  const migration = await runDatabaseCommand(config, 'migrate');
  assert.equal(migration.tables, 14);
  const result = await runDatabaseCommand(config, 'seed', options);
  const pool = createPool(config);
  try {
    const [[active]] = await pool.query('SELECT DATABASE() AS name');
    assert.equal(active.name, schema);
    assert.equal(result.schema, schema);
    assert.deepEqual(result.scenarios.map(row => row.active_staff), [1, 2, 0]);
    const [firstDay, secondDay, emptyDay] = result.scenarios.map(row => row.date);
    const serviceId = result.booking_service_id;
    const appointments = createAppointmentsService(pool, () => fromLocal(firstDay) - 60 * minute);
    for (const date of [firstDay, secondDay]) {
      assert.deepEqual((await appointments.availableSlots(serviceId, date)).slots.map(slot => slot.time),
        ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30']);
    }
    assert.deepEqual((await appointments.availableSlots(serviceId, emptyDay)).slots, []);
    const [[customer]] = await pool.execute('SELECT user_id AS id FROM ' + userTable + ' WHERE email=?', [result.customer_email]);
    const { appointment } = await appointments.book(customer.id, { serviceId, date: firstDay, time: '09:00' }, randomUUID());
    assert.equal(appointment.status, 'BOOKED');
    assert.equal((await appointments.availableSlots(serviceId, firstDay)).slots.some(slot => slot.time === '09:00'), false);
    const jobs = async () => (await pool.execute('SELECT trang_thai, noi_dung FROM nhaclich WHERE lichhen_id=? ORDER BY nhaclich_id', [appointment.id]))[0];
    assert.deepEqual((await jobs()).map(job => JSON.parse(job.noi_dung).kind), ['BOOKING_CONFIRMATION', 'APPOINTMENT_REMINDER']);
    assert.equal((await appointments.cancel(customer.id, appointment.id)).orderStatus, 'CANCELLED');
    assert.deepEqual((await jobs()).map(job => job.trang_thai), ['CANCELLED', 'CANCELLED']);
    assert.equal((await appointments.availableSlots(serviceId, firstDay)).slots.some(slot => slot.time === '09:00'), true);

    await pool.execute("UPDATE lichlamviec SET gio_ket_thuc='11:30:00', ghi_chu='Ca đã tùy chỉnh' WHERE ngay=?", [firstDay]);
    const list = async table => (await pool.query('SELECT * FROM ?? ORDER BY 1', [table]))[0];
    const tables = ['user', 'lichlamviec', 'lichhen', 'donhang', 'nhaclich'];
    const before = await Promise.all(tables.map(list));
    assert.equal(before[0].length, 5);
    assert.equal(before[1].length, 3);
    const repeated = await runDatabaseCommand(config, 'seed', { ...options, password: password + 'different' });
    assert.deepEqual(repeated.scenarios, result.scenarios);
    assert.deepEqual(await Promise.all(tables.map(list)), before);
  } finally {
    await pool.end();
  }
});
