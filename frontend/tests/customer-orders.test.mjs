import assert from 'node:assert/strict';
import test from 'node:test';
import { treatmentState } from '../src/features/customer-orders/model.ts';
import { customerOrderPath, customerOrdersPath, matchCustomerOrders, treatmentAnchor } from '../src/features/customer-orders/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';

const now = Date.parse('2026-12-16T00:00:00Z');
const item = { packageId: 7, activatedAt: '2026-12-10T00:00:00+07:00', expiresAt: '2026-12-18T00:00:00+07:00', totalSessions: 5 };

test('only a confirmed package with effective activation is shown as activated', () => {
  assert.equal(treatmentState(item, 'CONFIRMED', now), 'active');
  for (const status of ['PENDING', 'CANCELLED']) assert.equal(treatmentState(item, status, now), 'inactive');
  assert.equal(treatmentState({ ...item, activatedAt: null }, 'CONFIRMED', now), 'inactive');
  assert.equal(treatmentState({ ...item, activatedAt: '2026-12-17T00:00:00+07:00' }, 'CONFIRMED', now), 'inactive');
  assert.equal(treatmentState({ ...item, expiresAt: null }, 'CONFIRMED', now), 'active');
  const exhausted = { ...item, progress: { usedSessions: 2, bookedSessions: 3, remainingSessions: 0 } };
  assert.equal(treatmentState(exhausted, 'CONFIRMED', now), 'exhausted');
  assert.equal(treatmentState(exhausted, 'CONFIRMED', Date.parse(item.expiresAt)), 'expired');
  assert.equal(treatmentState(item, 'CONFIRMED', Date.parse(item.expiresAt)), 'expired');
});

test('order listing and detail remain customer-only login destinations and treatment anchors identify the purchased line', () => {
  const detail = customerOrderPath(12);
  assert.deepEqual(matchCustomerOrders(customerOrdersPath), { kind: 'list' });
  assert.deepEqual(matchCustomerOrders(detail), { kind: 'detail', id: '12' });
  assert.equal(treatmentAnchor(27), 'lieu-trinh-27');
  assert.notEqual(treatmentAnchor(27), treatmentAnchor(28));
  assert.equal(matchCustomerOrders('/nhan-vien/don-hang/12'), null);
  for (const path of [customerOrdersPath, detail]) {
    assert.equal(loginDestination(path, 'CUSTOMER'), path);
    assert.equal(loginDestination(path, 'STAFF'), '/nhan-vien');
    assert.equal(loginDestination(path, 'ADMIN'), '/quan-tri/tai-khoan');
  }
});
