import test from 'node:test';
import assert from 'node:assert/strict';
import { createShiftsApi, shiftErrorMessage } from '../src/features/admin-shifts/shifts.api.ts';
import { addDays, timeOptions, validateHours, validateNewShifts, weekStart } from '../src/features/admin-shifts/shifts.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';
import { ApiError } from '../src/services/apiClient.ts';

const shift = { id: 4, staffId: 9, staffName: 'Lê Bình', date: '2027-01-04', starts: '09:00', ends: '17:00', active: true };
const values = { staffIds: [9], from: '2027-01-04', to: '2027-01-10', weekdays: [1, 2], starts: '09:00', ends: '17:00' };
const fake = data => {
  const calls = [];
  return { calls, api: createShiftsApi(async (path, options) => { calls.push({ path, ...options }); return { status: 200, body: { data } }; }) };
};

test('week helpers start on Monday and cross month and year ends', () => {
  assert.equal(weekStart('2027-01-03'), '2026-12-28');
  assert.equal(weekStart('2026-12-28'), '2026-12-28');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('time options cover half hours and keep an unusual stored time', () => {
  assert.equal(timeOptions()[0], '06:00');
  assert.equal(timeOptions().at(-1), '23:00');
  assert.ok(timeOptions('09:15').includes('09:15'));
});

test('validates new shifts before sending', () => {
  const today = '2027-01-04';
  assert.equal(validateNewShifts(values, today), '');
  for (const change of [{ staffIds: [] }, { from: '' }, { from: '2027-01-03' }, { to: '2027-01-03' }, { to: '2027-02-04' },
    { weekdays: [] }, { to: '2027-01-04', weekdays: [7] }, { ends: '09:00' }]) {
    assert.notEqual(validateNewShifts({ ...values, ...change }, today), '', JSON.stringify(change));
  }
  assert.equal(validateNewShifts({ ...values, to: '2027-02-03' }, today), '');
  assert.notEqual(validateHours('10:00', '09:30'), '');
});

test('maps list, create and update requests', async () => {
  const list = fake({ shifts: [shift], staff: [{ id: 9, name: 'Lê Bình' }] });
  assert.deepEqual(await list.api.list('2027-01-04', '2027-01-10', 9), { shifts: [shift], staff: [{ id: 9, name: 'Lê Bình' }] });
  assert.equal(list.calls[0].path, '/admin/shifts?from=2027-01-04&to=2027-01-10&staff_id=9');
  const create = fake({ created: 2, skipped: 1 });
  assert.deepEqual(await create.api.create(values), { created: 2, skipped: 1 });
  const { staffIds, ...rest } = values;
  assert.deepEqual(create.calls[0], { path: '/admin/shifts', method: 'POST', body: { staff_ids: staffIds, ...rest } });
  const update = fake({ ...shift, active: false });
  assert.equal((await update.api.update(4, { active: false })).active, false);
  assert.deepEqual(update.calls[0], { path: '/admin/shifts/4', method: 'PATCH', body: { active: false } });
});

test('rejects malformed responses and hides server codes', async () => {
  await assert.rejects(fake({ shifts: [{ ...shift, starts: '9h' }], staff: [] }).api.list('2027-01-04', '2027-01-10'), { code: 'INVALID_RESPONSE' });
  assert.match(shiftErrorMessage(new ApiError(409, 'SHIFT_HAS_APPOINTMENTS')), /lịch hẹn/);
  assert.doesNotMatch(shiftErrorMessage(new ApiError(500, 'INTERNAL_ERROR')), /INTERNAL/);
});

test('only ADMIN returns to the shift page after login', () => {
  assert.equal(loginDestination('/quan-tri/lich-lam-viec', 'ADMIN'), '/quan-tri/lich-lam-viec');
  assert.equal(loginDestination('/quan-tri/lich-lam-viec', 'STAFF'), '/nhan-vien');
});
