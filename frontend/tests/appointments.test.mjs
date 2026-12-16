import test from 'node:test';
import assert from 'node:assert/strict';
import { appointmentsForTab, appointmentCounts, canCancelAppointment, calendarDate, displayAppointmentDate } from '../src/features/appointments/model.ts';
import { loadAppointments, loadAppointment, cancelAppointment, cancellationErrorMessage } from '../src/features/appointments/data.ts';
import { ApiError } from '../src/services/apiClient.ts';

const record = (id, date, time, status = 'BOOKED', extra = {}) => Object.freeze({ id, date, time, status, service: 'Chăm sóc', ...extra });

test('upcoming sorts nearest date/time first and does not mutate the source list', () => {
  const items = Object.freeze([
    record('later', '2027-01-01', '09:00'), record('evening', '2026-12-31', '17:00'),
    record('morning', '2026-12-31', '08:00'), record('finished', '2026-12-31', '07:00', 'COMPLETED'),
  ]);
  assert.deepEqual(appointmentsForTab(items, 'upcoming').map(item => item.id), ['morning', 'evening', 'later']);
  assert.deepEqual(items.map(item => item.id), ['later', 'evening', 'morning', 'finished']);
});

test('completed and cancelled show recent appointments first without mixing states', () => {
  for (const [tab, status] of [['completed', 'COMPLETED'], ['cancelled', 'CANCELLED']]) {
    const items = [record('old', '2026-11-30', '17:00', status), record('late', '2026-12-01', '15:00', status), record('early', '2026-12-01', '09:00', status), record('next', '2026-12-02', '08:00')];
    assert.deepEqual(appointmentsForTab(items, tab).map(item => item.id), ['late', 'early', 'old']);
  }
});

test('same-time rows have stable ordering and counts reflect all records in each tab', () => {
  const items = [record('b', '2026-12-13', '09:00'), record('a', '2026-12-13', '09:00'), record('c', '2026-12-10', '09:00', 'COMPLETED')];
  assert.deepEqual(appointmentsForTab(items, 'upcoming').map(item => item.id), ['a', 'b']);
  assert.deepEqual(appointmentCounts(items), { upcoming: 2, completed: 1, cancelled: 0 });
  assert.deepEqual(appointmentsForTab(items, 'cancelled'), []);
  assert.deepEqual(appointmentCounts([]), { upcoming: 0, completed: 0, cancelled: 0 });
});

test('cancellation requires explicit eligibility and can never act on terminal states', () => {
  const booked = record('a', '2026-12-13', '09:00');
  assert.equal(canCancelAppointment(booked), false);
  assert.equal(canCancelAppointment({ ...booked, cancellationAllowed: false }), false);
  assert.equal(canCancelAppointment({ ...booked, cancellationAllowed: true }), true);
  for (const status of ['COMPLETED', 'CANCELLED', 'CHECKED_IN', 'IN_SERVICE', 'NO_SHOW']) assert.equal(canCancelAppointment({ ...booked, status, cancellationAllowed: true }), false);
});


const apiRow = {
  id: 99, code: 'LH-99', serviceId: 2, serviceName: 'Chăm sóc', staffName: 'Nhân viên',
  durationMinutes: 30, price: '200000.00', startAt: '2026-12-14T09:00:00+07:00',
  endAt: '2026-12-14T09:30:00+07:00', status: 'BOOKED', paymentStatus: 'UNPAID', cancellationAllowed: true,
};
const ok = data => ({ status: 200, body: { success: true, data, message: 'OK' } });

test('real history reads each page and preserves numeric routes, display codes and Vietnam time', async () => {
  const controller = new AbortController();
  const paths = [];
  const items = await loadAppointments(controller.signal, async path => {
    paths.push(path);
    if (paths.length === 1) return ok({ page: 1, hasMore: true, items: Array.from({ length: 100 }, (_, i) => ({ ...apiRow, id: i + 1 })) });
    return ok({ page: 2, hasMore: false, items: [{ ...apiRow, id: 101, status: 'NO_SHOW' }] });
  });
  assert.deepEqual(paths, ['/appointments?page=1&limit=100', '/appointments?page=2&limit=100']);
  assert.equal(items.length, 101);
  assert.equal(items[0].id, '1');
  assert.equal(items[0].code, 'LH-99');
  assert.equal(items[0].date, '2026-12-14');
  assert.equal(items[0].time, '09:00');
  assert.equal(items[0].staffName, 'Nhân viên');
  assert.equal(items[0].price, '200.000 đ');
  assert.equal(appointmentCounts(items).completed, 1);
  assert.equal(appointmentsForTab(items, 'cancelled').length, 0);
  assert.deepEqual(calendarDate(items[0].date), { day: '14', monthYear: 'THÁNG 12 · 2026' });
  assert.equal(displayAppointmentDate(items[0].date), '14/12/2026');
});

test('history ignores aborted reads and rejects an invalid page instead of displaying mock data', async () => {
  const controller = new AbortController();
  await assert.rejects(loadAppointments(controller.signal, async () => {
    controller.abort();
    return ok({ page: 1, hasMore: false, items: [apiRow] });
  }), { name: 'AbortError' });
  await assert.rejects(loadAppointments(new AbortController().signal, async () => ok({ page: 2, hasMore: false, items: [] })), { code: 'INVALID_RESPONSE' });
});

test('detail and cancellation use the real appointment ID, and only accept confirmed cancellation', async () => {
  const detail = await loadAppointment('99', async path => {
    assert.equal(path, '/appointments/99');
    return ok(apiRow);
  });
  assert.equal(canCancelAppointment(detail), true);
  const cancelled = await cancelAppointment('99', async (path, options) => {
    assert.equal(path, '/appointments/99/cancel');
    assert.deepEqual(options, { method: 'POST', body: {} });
    return ok({ ...apiRow, status: 'CANCELLED', cancellationAllowed: false });
  });
  assert.equal(cancelled.status, 'CANCELLED');
  assert.equal(canCancelAppointment(cancelled), false);
  await assert.rejects(cancelAppointment('99', async () => ok(apiRow)), { code: 'INVALID_RESPONSE' });
  await assert.rejects(cancelAppointment('LH-99', async () => assert.fail('must not request')), { code: 'NOT_FOUND' });
  const denied = new ApiError(409, 'CANCELLATION_NOT_ALLOWED');
  await assert.rejects(cancelAppointment('99', async () => { throw denied; }), error => error === denied);
  assert.match(cancellationErrorMessage(denied), /liên hệ/);
  assert.match(cancellationErrorMessage(new ApiError(0, 'TIMEOUT')), /Chưa nhận được kết quả/);
});
