import test from 'node:test';
import assert from 'node:assert/strict';
import { createShiftsApi, shiftErrorMessage } from '../src/features/admin-shifts/shifts.api.ts';
import { appointmentWarnings, sortAppointments } from '../src/features/admin-shifts/appointments.ts';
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
  const listed = { ...shift, appointments: [{ id: 7, starts: '10:00', ends: '11:00', customerName: 'Hoa', serviceName: 'Massage' }] };
  const list = fake({ shifts: [listed], staff: [{ id: 9, name: 'Lê Bình' }] });
  assert.deepEqual(await list.api.list('2027-01-04', '2027-01-10', 9), { shifts: [listed], staff: [{ id: 9, name: 'Lê Bình' }] });
  assert.equal(list.calls[0].path, '/admin/shifts?from=2027-01-04&to=2027-01-10&staff_id=9');
  const create = fake({ created: 2, skipped: 1 });
  assert.deepEqual(await create.api.create(values), { created: 2, skipped: 1 });
  const { staffIds, ...rest } = values;
  assert.deepEqual(create.calls[0], { path: '/admin/shifts', method: 'POST', body: { staff_ids: staffIds, ...rest } });
  const update = fake({ ...shift, active: false });
  assert.equal((await update.api.update(4, { active: false })).active, false);
  assert.deepEqual(update.calls[0], { path: '/admin/shifts/4', method: 'PATCH', body: { active: false } });
});

const visit = (id, starts, ends, status) => ({ id, starts, ends, customerName: 'Hoa', serviceName: 'Massage', ...(status ? { status } : {}) });

test('sorts appointments and warns about clashes and times outside the shift', () => {
  const items = [visit(1, '10:00', '11:00'), visit(2, '08:30', '09:30'), visit(3, '10:30', '11:30'), visit(4, '11:30', '12:00'), visit(5, '10:00', '11:00', 'CANCELLED')];
  assert.deepEqual(sortAppointments(items).map(item => item.id), [2, 1, 5, 3, 4]);
  const { overlapping, outside } = appointmentWarnings(shift, items);
  assert.deepEqual([[...overlapping], [...outside]], [[1, 3], [2]]);
});

test('keeps the shift when its appointments are missing or malformed, and never invents a status', async () => {
  const read = async appointments => (await fake({ shifts: [{ ...shift, appointments }], staff: [] }).api.list('2027-01-04', '2027-01-10')).shifts[0].appointments;
  assert.equal(await read(undefined), null);
  assert.equal(await read([{ id: 1 }]), null);
  assert.deepEqual(await read([]), []);
  assert.deepEqual(await read([visit(1, '10:00', '11:00', 'IN_SERVICE'), visit(2, '12:00', '13:00', 'PENDING'), visit(3, '14:00', '15:00')]),
    [visit(1, '10:00', '11:00', 'IN_SERVICE'), visit(2, '12:00', '13:00'), visit(3, '14:00', '15:00')]);
});

test('previews leave and sends back the replacements that were shown', async () => {
  const item = { id: 7, code: 'LH-7', starts: '10:00', ends: '11:00', serviceName: 'Massage', customerName: 'Hoa', replacement: { id: 5, name: 'An' }, reason: null };
  const preview = fake({ appointments: [item] });
  assert.deepEqual(await preview.api.leavePlan(4), [item]);
  assert.equal(preview.calls[0].path, '/admin/shifts/4/leave');
  await assert.rejects(fake({ appointments: [{ ...item, replacement: null }] }).api.leavePlan(4), { code: 'INVALID_RESPONSE' });
  const grant = fake({ moved: 1 });
  assert.equal(await grant.api.grantLeave(4, [item]), 1);
  assert.deepEqual(grant.calls[0], { path: '/admin/shifts/4/leave', method: 'POST', body: { replacements: [{ appointment_id: 7, staff_id: 5 }] } });
});

test('rejects malformed responses and hides server codes', async () => {
  await assert.rejects(fake({ shifts: [{ ...shift, appointments: [], starts: '9h' }], staff: [] }).api.list('2027-01-04', '2027-01-10'), { code: 'INVALID_RESPONSE' });
  assert.match(shiftErrorMessage(new ApiError(409, 'SHIFT_HAS_APPOINTMENTS')), /lịch hẹn/);
  assert.doesNotMatch(shiftErrorMessage(new ApiError(500, 'INTERNAL_ERROR')), /INTERNAL/);
});

test('only ADMIN returns to the shift page after login', () => {
  assert.equal(loginDestination('/quan-tri/lich-lam-viec', 'ADMIN'), '/quan-tri/lich-lam-viec');
  assert.equal(loginDestination('/quan-tri/lich-lam-viec', 'STAFF'), '/nhan-vien');
});
