import assert from 'node:assert/strict';
import test from 'node:test';
import { availableStarts, fromLocal, localDateIsValid, overlaps, toSql } from '../../src/modules/appointments/appointment-time.js';

const date = '2031-07-04';
const before = fromLocal(date, '08:00:00');
const shift = (staffId, starts = '09:00:00', ends = '11:00:00') => ({ staffId, starts, ends });
const appointment = (staffId, start, end) => ({ staffId, starts: date + ' ' + start, ends: date + ' ' + end });
const times = (duration, shifts, appointments = [], now = before) => availableStarts(date, duration, shifts, appointments, now)
  .map(value => toSql(value).slice(11, 16));

test('validates Vietnam local dates, leap days and the UTC+7 day boundary', () => {
  assert.equal(localDateIsValid('2032-02-29'), true);
  for (const invalid of ['2031-02-29', '2031-13-01', '2031-07-4']) assert.equal(localDateIsValid(invalid), false);
  assert.equal(fromLocal(date), Date.parse('2031-07-03T17:00:00Z'));
  assert.equal(toSql(fromLocal(date)), date + ' 00:00:00');
});

test('rounds an off-grid start up and only offers services ending within the shift', () => {
  const shifts = [shift(1, '09:15:00', '11:00:00')];
  assert.deepEqual(times(30, shifts), ['09:30', '10:00', '10:30']);
  assert.deepEqual(times(60, shifts), ['09:30', '10:00']);
  assert.deepEqual(times(91, shifts), []);
  assert.deepEqual(times(30, []), []);
});

test('the current minute is unavailable and no slots are returned after the shift', () => {
  assert.deepEqual(times(30, [shift(1)], [], fromLocal(date, '09:30:00')), ['10:00', '10:30']);
  assert.deepEqual(times(30, [shift(1)], [], fromLocal(date, '11:00:00')), []);
});

test('adjacent intervals do not overlap but even a one-minute intersection does', () => {
  assert.equal(overlaps(9 * 60, 10 * 60, 10 * 60, 11 * 60), false);
  assert.equal(overlaps(10 * 60, 11 * 60, 9 * 60, 10 * 60), false);
  assert.equal(overlaps(9 * 60, 10 * 60, 10 * 60 - 1, 11 * 60), true);
  assert.deepEqual(times(30, [shift(1)], [appointment(1, '09:30:00', '10:30:00')]), ['09:00', '10:30']);
});

test('another free staff member restores capacity while identical start times appear once', () => {
  const bookings = [appointment(1, '09:00:00', '10:00:00')];
  assert.deepEqual(times(30, [shift(2, '10:00:00', '11:00:00'), shift(1), shift(2)], bookings),
    ['09:00', '09:30', '10:00', '10:30']);
  assert.deepEqual(times(30, [shift(1), shift(2)], [...bookings, appointment(2, '09:00:00', '10:00:00')]),
    ['10:00', '10:30']);
});
