import test from 'node:test';
import assert from 'node:assert/strict';
import { durationText, freeGaps, shiftTotals, timelineRange, timelineRows } from '../src/features/admin-shifts/timeline.ts';

const date = '2027-01-04';
const visit = (id, starts, ends, status) => ({ id, starts, ends, customerName: 'Hoa', serviceName: 'Massage', ...(status ? { status } : {}) });
const shift = (id, staffId, appointments, change = {}) => ({ id, staffId, staffName: 'NV ' + staffId, date, starts: '09:00', ends: '17:00', active: true, appointments, ...change });
const text = gaps => gaps.map(gap => [gap.from / 60, gap.to / 60]);

test('finds free time around appointments, ignoring cancelled ones', () => {
  assert.deepEqual(text(freeGaps(shift(1, 1, []))), [[9, 17]]);
  assert.deepEqual(text(freeGaps(shift(1, 1, [visit(1, '12:00', '13:00'), visit(2, '09:00', '10:00'), visit(3, '12:30', '14:00'), visit(4, '15:00', '16:00', 'CANCELLED')]))), [[10, 12], [14, 17]]);
  assert.deepEqual(freeGaps(shift(1, 1, [visit(1, '08:00', '18:00')])), []);
  assert.deepEqual(text(freeGaps(shift(1, 1, [visit(1, '18:00', '19:00')]))), [[9, 17]]);
});

test('does not claim free time for unknown appointments or a shift that is off', () => {
  assert.deepEqual(freeGaps(shift(1, 1, null)), []);
  assert.deepEqual(freeGaps(shift(1, 1, [], { active: false })), []);
});

test('puts clashing appointments in separate lanes and lists staff without a shift', () => {
  const shifts = [shift(1, 1, [visit(1, '09:00', '10:00'), visit(2, '09:30', '10:30'), visit(3, '10:00', '11:00')]), shift(2, 1, [], { date: '2027-01-05' }), shift(3, 8, [])];
  const rows = timelineRows(shifts, [{ id: 1, name: 'An' }, { id: 2, name: 'Bình' }], date);
  assert.deepEqual(rows.map(row => [row.name, row.shifts.length, row.lanes]), [['An', 1, 2], ['Bình', 0, 1], ['NV 8', 1, 1]]);
  assert.deepEqual(rows[0].cards.map(card => card.lane), [0, 1, 0]);
  assert.equal(rows[0].freeMinutes, 360);
});

test('the axis covers whole hours from first to last shift, including appointments outside it', () => {
  const range = shifts => { const value = timelineRange(timelineRows(shifts, [], date)); return value && [value.from / 60, value.to / 60]; };
  assert.equal(range([]), null);
  assert.deepEqual(range([shift(1, 1, [], { starts: '09:30' }), shift(2, 2, [], { ends: '20:15' })]), [9, 21]);
  assert.deepEqual(range([shift(1, 1, [visit(1, '08:00', '08:30')])]), [8, 17]);
});

test('week totals come from the shifts and never hide a list that did not load', () => {
  const morning = shift(1, 1, [visit(1, '09:00', '10:00')], { ends: '12:30' });
  assert.deepEqual(shiftTotals([morning, shift(2, 1, [])]), { shifts: 2, appointments: 1, minutes: 690 });
  assert.equal(shiftTotals([morning, shift(2, 1, null)]).appointments, null);
  assert.deepEqual(shiftTotals([]), { shifts: 0, appointments: 0, minutes: 0 });
});

test('writes durations in words', () => {
  assert.deepEqual([345, 60, 45, 0].map(durationText), ['5 giờ 45 phút', '1 giờ', '45 phút', '0 phút']);
});
