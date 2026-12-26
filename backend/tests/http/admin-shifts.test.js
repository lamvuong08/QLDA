// Work shift API over HTTP with an in-memory repository; NOT the MySQL integration suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { memoryRepository, captureMailer, config } from '../helpers/memory.js';

const password = 'AdminPassword123!';
const path = '/api/admin/shifts';
const clock = () => Date.parse('2031-07-02T10:00:00+07:00'); // Wednesday
const input = { staff_ids: [2], from: '2031-07-02', to: '2031-07-08', weekdays: [1, 2, 3, 4, 5, 6, 7], starts: '09:00', ends: '17:00' };

function memoryShifts(users) {
  const shifts = [], appointments = [];
  const view = row => ({ ...row, staffName: users.get(row.staffId).ho_ten });
  const db = {
    list: async q => shifts.filter(s => s.date >= q.from && s.date <= q.to && (!q.staff_id || s.staffId === q.staff_id)).map(view),
    activeStaff: async () => [...users.values()].filter(u => u.role === 'STAFF' && u.trang_thai === 1).map(u => ({ id: u.user_id, name: u.ho_ten })),
    byId: async id => { const row = shifts.find(s => s.id === id); return row ? view(row) : null; },
    lockStaff: async ids => ids.filter(id => users.has(id)).map(id => ({ id, role: users.get(id).role, active: users.get(id).trang_thai })),
    staffShifts: async (ids, from, to) => shifts.filter(s => ids.includes(s.staffId) && s.date >= from && s.date <= to).map(view),
    openAppointments: async (staffId, date) => appointments.filter(a => a.staffId === staffId && a.starts.startsWith(date)),
    insert: async row => { shifts.push({ id: shifts.length + 1, ...row, active: 1 }); },
    update: async (id, next) => { Object.assign(shifts.find(s => s.id === id), next, { active: next.active ? 1 : 0 }); },
  };
  return { ...db, transact: work => work(db), shifts, appointments };
}

async function setup() {
  const repository = memoryRepository(), shifts = memoryShifts(repository.rows);
  const api = request(createApp({ config, repository, mailer: captureMailer(), shiftsRepository: shifts, appointmentClock: clock }));
  const login = async (email, role) => {
    await api.post('/api/auth/register').send({ email, password, ho_ten: role, sdt: '0901234567' }).expect(201);
    [...repository.rows.values()].at(-1).role = role;
    return 'Bearer ' + (await api.post('/api/auth/login').send({ email, password }).expect(200)).body.data.access_token;
  };
  const admin = await login('admin@example.test', 'ADMIN'), staff = await login('staff@example.test', 'STAFF');
  const call = (method, url, body, token = admin) => api[method](url).set('Authorization', token).send(body);
  return { api, call, login, staff, shifts, users: repository.rows };
}

test('only ADMIN can read or change shifts', async () => {
  const f = await setup();
  await f.api.get(path).expect(401);
  for (const [method, url] of [['get', path], ['post', path], ['patch', path + '/1']]) {
    assert.equal((await f.call(method, url, method === 'get' ? undefined : input, f.staff).expect(403)).body.code, 'FORBIDDEN');
  }
});

test('staff read only their own active shifts', async () => {
  const f = await setup(), own = '/api/staff/shifts', week = '?from=2031-07-02&to=2031-07-08';
  await f.login('other@example.test', 'STAFF');
  await f.call('post', path, { ...input, staff_ids: [2, 3], to: '2031-07-03' }).expect(201);
  f.shifts.shifts.find(s => s.staffId === 2 && s.date === '2031-07-03').active = 0;
  await f.api.get(own + week).expect(401);
  await f.call('get', own + week).expect(403);
  const list = await f.call('get', own + week, undefined, f.staff).expect(200);
  assert.deepEqual(list.body.data, { shifts: [{ id: 1, staffId: 2, staffName: 'STAFF', date: '2031-07-02', starts: '09:00', ends: '17:00', active: true }] });
  assert.equal(list.headers['cache-control'], 'no-store');
  for (const query of [week + '&staff_id=3', '', '?from=2031-07-01&to=2031-08-01']) {
    assert.equal((await f.call('get', own + query, undefined, f.staff).expect(400)).body.code, 'VALIDATION_ERROR', query);
  }
  for (const method of ['post', 'patch']) await f.call(method, own, input, f.staff).expect(404);
});

test('creates a week, lists it, and skips days that overlap', async () => {
  const f = await setup();
  assert.deepEqual((await f.call('post', path, input).expect(201)).body.data, { created: 7, skipped: 0 });
  const list = await f.call('get', path + '?from=2031-07-02&to=2031-07-08').expect(200);
  assert.equal(list.body.data.shifts.length, 7);
  assert.deepEqual(list.body.data.shifts[0], { id: 1, staffId: 2, staffName: 'STAFF', date: '2031-07-02', starts: '09:00', ends: '17:00', active: true });
  assert.deepEqual(list.body.data.staff, [{ id: 2, name: 'STAFF' }]);
  assert.equal(list.headers['cache-control'], 'no-store');
  assert.equal((await f.call('post', path, { ...input, starts: '16:00', ends: '18:00' }).expect(409)).body.code, 'SHIFT_OVERLAP');
  assert.deepEqual((await f.call('post', path, { ...input, to: '2031-07-09' }).expect(201)).body.data, { created: 1, skipped: 7 });
  // Back-to-back shifts do not overlap.
  await f.call('post', path, { ...input, starts: '17:00', ends: '20:00' }).expect(201);
});

test('creates only on the chosen ISO weekdays', async () => {
  const f = await setup();
  await f.call('post', path, { ...input, weekdays: [6, 7] }).expect(201);
  assert.deepEqual(f.shifts.shifts.map(s => s.date), ['2031-07-05', '2031-07-06']);
});

test('rejects invalid input, past days and non-staff accounts', async () => {
  const f = await setup();
  for (const change of [{ starts: '17:00' }, { ends: '25:00' }, { staff_ids: [] }, { weekdays: [0] }, { to: '2031-07-01' }, { to: '2031-08-02' }, { extra: 1 }]) {
    assert.equal((await f.call('post', path, { ...input, ...change }).expect(400)).body.code, 'VALIDATION_ERROR', JSON.stringify(change));
  }
  assert.equal((await f.call('post', path, { ...input, from: '2031-07-01' }).expect(409)).body.code, 'SHIFT_IN_PAST');
  for (const id of [1, 99]) assert.equal((await f.call('post', path, { ...input, staff_ids: [id] }).expect(404)).body.code, 'STAFF_NOT_FOUND');
  f.users.get(2).trang_thai = 0;
  await f.call('post', path, input).expect(404);
  assert.equal(f.shifts.shifts.length, 0);
  await f.call('get', path + '?from=2031-07-01&to=2031-08-01').expect(400);
  await f.call('patch', path + '/abc', { active: false }).expect(400);
  await f.call('patch', path + '/99', { active: false }).expect(404);
});

test('edits, disables and re-creates a shift', async () => {
  const f = await setup();
  await f.call('post', path, { ...input, to: input.from }).expect(201);
  const edited = await f.call('patch', path + '/1', { ends: '12:00' }).expect(200);
  assert.equal(edited.body.data.ends, '12:00');
  await f.call('patch', path + '/1', { ends: '08:00' }).expect(400);
  await f.call('post', path, { ...input, to: input.from, starts: '13:00' }).expect(201);
  assert.equal((await f.call('patch', path + '/1', { ends: '14:00' }).expect(409)).body.code, 'SHIFT_OVERLAP');
  await f.call('patch', path + '/1', { active: false }).expect(200);
  assert.equal((await f.call('patch', path + '/2', { starts: '09:00' }).expect(409)).body.code, 'SHIFT_START_TAKEN');
  // Creating again with the same start revives the disabled row instead of hitting the unique key.
  await f.call('post', path, { ...input, to: input.from, ends: '11:00' }).expect(201);
  assert.equal(f.shifts.shifts.length, 2);
  assert.deepEqual([f.shifts.shifts[0].ends, f.shifts.shifts[0].active], ['11:00:00', 1]);
});

test('keeps shifts that still hold customer appointments', async () => {
  const f = await setup();
  await f.call('post', path, { ...input, to: input.from }).expect(201);
  f.shifts.appointments.push({ staffId: 2, starts: '2031-07-02 15:00:00', ends: '2031-07-02 16:00:00' });
  for (const body of [{ active: false }, { ends: '15:30' }, { starts: '15:30' }]) {
    assert.equal((await f.call('patch', path + '/1', body).expect(409)).body.code, 'SHIFT_HAS_APPOINTMENTS');
  }
  await f.call('patch', path + '/1', { starts: '15:00', ends: '16:00' }).expect(200);
});
