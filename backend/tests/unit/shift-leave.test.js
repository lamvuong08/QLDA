import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planLeave } from '../../src/modules/time-slots/shift-leave.js';

const at = time => `2031-07-02 ${time}:00`;
const shift = (staffId, starts = '09:00:00', ends = '17:00:00') => ({ staffId, starts, ends });
const booked = (id, staffId, from, to, status = 'BOOKED') => ({ id, staffId, status, starts: at(from), ends: at(to) });
const plan = (shifts, items, now = at('08:00')) => planLeave(shift(1), shifts, items, now).map(row => [row.item.id, row.staffId, row.reason]);

test('shares appointments between free staff, fewest appointments first', () => {
  const items = [booked(1, 1, '09:00', '10:00'), booked(2, 1, '10:00', '11:00'), booked(3, 1, '11:00', '12:00'), booked(4, 2, '15:00', '16:00')];
  assert.deepEqual(plan([shift(2), shift(3)], items), [[1, 3, null], [2, 2, null], [3, 3, null]]);
});

test('needs a covering shift and no overlap; touching times are fine', () => {
  const item = booked(1, 1, '10:00', '11:00');
  assert.deepEqual(plan([shift(2, '10:30:00')], [item]), [[1, null, 'NO_STAFF']]);
  assert.deepEqual(plan([shift(2)], [item, booked(2, 2, '10:30', '11:30')]), [[1, null, 'NO_STAFF']]);
  assert.deepEqual(plan([shift(2)], [item, booked(2, 2, '11:00', '12:00'), booked(3, 2, '09:00', '10:00', 'COMPLETED')]), [[1, 2, null]]);
});

test('keeps finished appointments and blocks those in progress', () => {
  const items = [booked(1, 1, '09:00', '10:00'), booked(2, 1, '10:00', '11:00'), booked(3, 1, '11:00', '12:00', 'CHECKED_IN'), booked(4, 1, '13:00', '14:00')];
  assert.deepEqual(plan([shift(2)], items, at('10:30')), [[2, null, 'IN_PROGRESS'], [3, null, 'IN_PROGRESS'], [4, 2, null]]);
});

test('ignores appointments of another shift of the same person', () => {
  assert.deepEqual(planLeave(shift(1, '09:00:00', '12:00:00'), [shift(2)], [booked(1, 1, '13:00', '14:00')], at('08:00')), []);
});
