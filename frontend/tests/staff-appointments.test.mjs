import assert from 'node:assert/strict';
import test from 'node:test';
import { appointmentsFromShifts, filterAppointments, placeAppointments } from '../src/features/staff-appointments/model.ts';

const shift = (date, appointments) => ({ id: 1, staffId: 1, staffName: 'A', date, starts: '08:00', ends: '17:00', active: true, appointments });
const item = (id, starts, ends, customerName = 'Nguyễn Văn An', status) => ({ id, starts, ends, customerName, serviceName: 'Massage', ...(status ? { status } : {}) });

test('flattens shifts, drops duplicates and flags unusable lists', () => {
  const { items, incomplete } = appointmentsFromShifts([shift('2026-12-29', [item(2, '10:00', '11:00'), item(1, '09:00', '10:00')]), shift('2026-12-29', [item(1, '09:00', '10:00')]), shift('2026-12-30', null)]);
  assert.deepEqual(items.map(row => row.id), [1, 2]);
  assert.equal(incomplete, true);
});

test('places simultaneous appointments in separate lanes', () => {
  const flat = appointmentsFromShifts([shift('2026-12-29', [item(1, '09:00', '10:00'), item(2, '09:00', '09:30'), item(3, '09:30', '10:30'), item(4, '12:00', '13:00')])]).items;
  const placed = Object.fromEntries(placeAppointments(flat).map(row => [row.id, row]));
  assert.equal(placed[1].lanes, 2);
  assert.notEqual(placed[1].lane, placed[2].lane);
  assert.equal(placed[3].lane, placed[2].lane);
  assert.equal(placed[4].lanes, 1);
});

test('searches customers without accents and filters by status and date', () => {
  const flat = appointmentsFromShifts([shift('2026-12-29', [item(1, '09:00', '10:00', 'Nguyễn Văn An', 'BOOKED'), item(2, '10:00', '11:00', 'Lê Đức', 'CANCELLED'), item(3, '11:00', '12:00', 'Trần Bình')]), shift('2026-12-30', [item(4, '09:00', '10:00', 'Nguyen Van Binh', 'BOOKED')])]).items;
  const ids = filters => filterAppointments(flat, { search: '', status: 'ALL', date: '', ...filters }).map(row => row.id);
  assert.deepEqual(ids({ search: 'nguyen van' }), [1, 4]);
  assert.deepEqual(ids({ search: 'duc' }), [2]);
  assert.deepEqual(ids({ status: 'BOOKED', date: '2026-12-30' }), [4]);
  assert.deepEqual(ids({ status: 'UNKNOWN' }), [3]);
});
