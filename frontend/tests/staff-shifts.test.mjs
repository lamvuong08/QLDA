import test from 'node:test';
import assert from 'node:assert/strict';
import { createStaffShiftsApi, weekDays } from '../src/features/staff-shifts/staffShifts.api.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';

const shift = { id: 4, staffId: 9, staffName: 'Lê Bình', date: '2027-01-01', starts: '13:00', ends: '17:00', active: true,
  appointments: [{ id: 7, starts: '14:00', ends: '15:00', customerName: 'Hoa', serviceName: 'Massage' }] };

test('requests the week without a staff id and rejects malformed data', async () => {
  const paths = [];
  const api = data => createStaffShiftsApi(async path => { paths.push(path); return { status: 200, body: { data } }; });
  assert.deepEqual(await api({ shifts: [shift] }).list('2026-12-28', '2027-01-03'), [shift]);
  assert.deepEqual(paths, ['/staff/shifts?from=2026-12-28&to=2027-01-03']);
  for (const data of [null, {}, { shifts: [{ ...shift, ends: '17h' }] }]) {
    await assert.rejects(api(data).list('2026-12-28', '2027-01-03'), { code: 'INVALID_RESPONSE' });
  }
});

test('shows seven days and orders shifts within a day', () => {
  const days = weekDays('2026-12-28', [shift, { ...shift, id: 5, starts: '08:00', ends: '12:00' }]);
  assert.deepEqual(days.map(day => day.date).filter((_, index) => index % 6 === 0), ['2026-12-28', '2027-01-03']);
  assert.deepEqual(days.map(day => day.shifts.length), [0, 0, 0, 0, 2, 0, 0]);
  assert.deepEqual(days[4].shifts.map(item => item.id), [5, 4]);
});

test('only STAFF returns to the page after login', () => {
  const path = '/nhan-vien/lich-lam-viec';
  assert.equal(loginDestination(path, 'STAFF'), path);
  assert.equal(loginDestination(path, 'ADMIN'), '/quan-tri/tai-khoan');
  assert.equal(loginDestination(path, 'CUSTOMER'), '/ho-so');
});
