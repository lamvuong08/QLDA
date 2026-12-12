import test from 'node:test';
import assert from 'node:assert/strict';
import { availableSlots, bookingHref, displayDate, endTime, initialSelection, isDate, parseSelection, readReceipt, receiptKey, saveReceipt, slotState, spaNow, timeSlots, timeSlotGroups } from '../src/features/booking/model.ts';

const now = new Date('2026-12-11T03:15:00Z'); // 10:15 in Vietnam
const ids = ['massage', 'cham-soc-da', 'goi-duong-sinh'];
const selection = { serviceId: 'massage', date: '2026-12-12', time: '09:00' };

test('Vietnam dates and times are independent of the browser timezone', () => {
  assert.deepEqual(spaNow(now), { date: '2026-12-11', time: '10:15' });
  assert.deepEqual(spaNow(new Date('2026-12-11T17:30:00Z')), { date: '2026-12-12', time: '00:30' });
  assert.equal(displayDate('2026-12-11'), '11/12/2026');
});

test('calendar input rejects malformed and impossible dates, including non-leap February', () => {
  for (const date of ['2026-02-29', '2026-12-32', '2026-13-01', '2026-12-1', '', 'not-date']) assert.equal(isDate(date), false);
  assert.equal(isDate('2028-02-29'), true);
});

test('slots preserve the Figma interval and disable occupied or elapsed slots', () => {
  assert.equal(timeSlots.length, 28);
  assert.equal(timeSlots.at(-1), '22:30');
  assert.equal(slotState('2026-12-10', '21:00', now), 'past');
  assert.equal(slotState('2026-12-11', '10:00', now), 'past');
  assert.equal(slotState('2026-12-11', '10:30', now), 'available');
  assert.equal(slotState('2026-12-12', '11:00', now), 'occupied');
  assert.equal(slotState('2026-12-12', '10:15', now), 'occupied');
});

test('selection chooses the first future slot and rolls over to the next day after the last slot', () => {
  assert.equal(initialSelection(new URLSearchParams(), ids, now).time, '10:30');
  assert.deepEqual(initialSelection(new URLSearchParams(), ids, new Date('2026-12-31T16:00:00Z')), { serviceId: 'massage', date: '2027-01-01', time: '09:00' });
  const late = initialSelection(new URLSearchParams('date=2026-12-11'), ids, new Date('2026-12-11T16:00:00Z'));
  assert.equal(late.time, '');
  assert.equal(availableSlots(late.date, new Date('2026-12-11T16:00:00Z')).length, 0);
});

test('confirmation requires known service, valid future date and available time', () => {
  const params = new URL(bookingHref('/dat-lich/xac-nhan', selection), 'https://example.com').searchParams;
  assert.deepEqual(parseSelection(params, ids, now), selection);
  for (const query of ['', 'service=unknown&date=2026-12-12&time=09%3A00', 'service=massage&date=2026-12-10&time=09%3A00', 'service=massage&date=2026-12-12&time=11%3A00']) assert.equal(parseSelection(new URLSearchParams(query), ids, now), null);
});

test('end time uses the chosen service duration', () => {
  assert.equal(endTime('09:00', 60), '10:00');
  assert.equal(endTime('09:00', 75), '10:15');
  assert.equal(endTime('09:00', 45), '09:45');
  assert.equal(endTime('22:30', 75), '23:45');
});

test('morning, afternoon and evening preserve every original slot exactly once', () => {
  assert.deepEqual(timeSlotGroups.flatMap(group => group.times), timeSlots);
  assert.equal(new Set(timeSlotGroups.flatMap(group => group.times)).size, 28);
  assert.equal(timeSlotGroups[0].times.at(-1), '11:30');
  assert.equal(timeSlotGroups[1].times[0], '12:00');
  assert.equal(timeSlotGroups[1].times.at(-1), '17:30');
  assert.equal(timeSlotGroups[2].times[0], '18:00');
});

test('a selected time is revalidated at the minute boundary and when changing dates', () => {
  assert.equal(slotState('2026-12-11', '10:30', new Date('2026-12-11T03:29:59Z')), 'available');
  assert.equal(slotState('2026-12-11', '10:30', new Date('2026-12-11T03:30:00Z')), 'past');
  assert.equal(availableSlots('2026-12-10', now).includes('09:00'), false);
  assert.equal(availableSlots('2026-12-12', now).includes('09:00'), true);
});

test('receipt storage never persists contact data and accepts only explicit demo receipts', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  saveReceipt(storage, { ...selection, email: 'private@example.com', fullName: 'Private', password: 'secret' }, 'LH-DEMO-1234');
  assert.deepEqual(JSON.parse(data.get(receiptKey)), { mode: 'demo', id: 'LH-DEMO-1234', ...selection });
  assert.deepEqual(readReceipt(storage, ids), { mode: 'demo', id: 'LH-DEMO-1234', ...selection });
  for (const value of ['broken json', 'null', '{}', JSON.stringify({ ...selection, mode: 'real', id: 'LH-001' })]) {
    storage.setItem(receiptKey, value);
    assert.equal(readReceipt(storage, ids), null);
  }
  assert.equal(readReceipt({ getItem() { throw new Error('blocked'); } }, ids), null);
  assert.throws(() => saveReceipt({ setItem() { throw new Error('blocked'); } }, selection, 'LH-DEMO-1234'), /blocked/);
});
