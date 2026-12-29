import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkTransition } from '../../src/modules/appointments/visit-actions.js';

const visit = { startAt: '2031-02-03 09:00:00', endAt: '2031-02-03 10:00:00', orderStatus: 'PENDING' };
test('QLDA-23 BOOKED is already confirmed, check-in and no-show use opposite sides of the end boundary', () => {
  const booked = { ...visit, status: 'BOOKED' };
  assert.throws(() => checkTransition(booked, 'CHECKED_IN', '2031-02-02 09:00:00'), { code: 'CHECK_IN_TIME' });
  assert.doesNotThrow(() => checkTransition(booked, 'CHECKED_IN', visit.startAt));
  assert.throws(() => checkTransition(booked, 'CHECKED_IN', visit.endAt), { code: 'CHECK_IN_TIME' });
  assert.throws(() => checkTransition(booked, 'NO_SHOW', '2031-02-03 09:59:59'), { code: 'TOO_EARLY' });
  assert.doesNotThrow(() => checkTransition(booked, 'NO_SHOW', visit.endAt));
});

test('QLDA-23 no reversal from terminal statuses or cancellation during service', () => {
  for (const status of ['COMPLETED', 'CANCELLED', 'NO_SHOW']) {
    for (const target of ['CHECKED_IN', 'IN_SERVICE', 'CANCELLED', 'COMPLETED', 'NO_SHOW']) {
      assert.throws(() => checkTransition({ ...visit, status }, target, visit.endAt), { code: 'INVALID_TRANSITION' });
    }
  }
  assert.throws(() => checkTransition({ ...visit, status: 'IN_SERVICE' }, 'CANCELLED', visit.endAt), { status: 409 });
});
