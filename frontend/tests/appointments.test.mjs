import test from 'node:test';
import assert from 'node:assert/strict';
import { appointmentsForTab, appointmentCounts, canCancelAppointment, calendarDate, displayAppointmentDate } from '../src/features/appointments/model.ts';
import { createAppointmentExamples, loadAppointments } from '../src/features/appointments/data.ts';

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
  for (const status of ['COMPLETED', 'CANCELLED']) assert.equal(canCancelAppointment({ ...booked, status, cancellationAllowed: true }), false);
});

test('mock dates remain meaningful across year and month boundaries; missing metadata is not invented', () => {
  const items = createAppointmentExamples('2026-12-31');
  assert.equal(items[0].date, '2027-01-02');assert.equal(items[1].date, '2026-12-23');
  assert.equal(items[0].durationMinutes, 60);
  for (const item of items.slice(1)) for (const key of ['durationMinutes', 'price', 'staffName', 'roomName', 'cancellationAllowed']) assert.equal(Object.hasOwn(item, key), false);
  assert.deepEqual(calendarDate('2027-01-02'), { day: '02', monthYear: 'THÁNG 1 · 2027' });
  assert.equal(displayAppointmentDate('2027-01-02'), '02/01/2027');
  assert.equal(createAppointmentExamples('2028-02-28')[0].date, '2028-03-01');
});

test('mock loader is abortable and returns isolated data without network side effects', async () => {
  const controller = new AbortController();controller.abort();
  await assert.rejects(loadAppointments(controller.signal), { name: 'AbortError' });
  const signal = new AbortController().signal;
  const first = await loadAppointments(signal);first[0].service = 'Changed only in caller';
  const second = await loadAppointments(signal);assert.equal(second[0].service, 'Massage thư giãn');
  assert.deepEqual(appointmentCounts(second), { upcoming: 1, completed: 1, cancelled: 1 });
});
