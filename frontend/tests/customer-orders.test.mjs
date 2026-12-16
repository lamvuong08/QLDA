import assert from 'node:assert/strict';
import test from 'node:test';
import { customerCounterOrders, linkedBookingHref, treatmentProgress, treatmentState } from '../src/features/customer-orders/model.ts';
import { customerOrderPath, customerOrdersPath, matchCustomerOrders, treatmentAnchor } from '../src/features/customer-orders/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';

const now = Date.parse('2026-12-16T00:00:00Z');
const tracking = { activatedAt: '2026-12-10T00:00:00Z', expiresAt: '2026-12-18T00:00:00Z', usedSessions: 2 };
const order = { status: 'PAID', totalSessions: 5, tracking };

test('progress clamps used counts and invalid totals to valid session counts', () => {
  assert.deepEqual(treatmentProgress(5, 2), { total: 5, used: 2, remaining: 3 });
  assert.deepEqual(treatmentProgress(5, -2), { total: 5, used: 0, remaining: 5 });
  assert.deepEqual(treatmentProgress(5, 99), { total: 5, used: 5, remaining: 0 });
  assert.deepEqual(treatmentProgress(NaN, 2), { total: 0, used: 0, remaining: 0 });
});

test('only a paid, activated, valid treatment with remaining sessions is bookable', () => {
  assert.equal(treatmentState(order, now), 'active');
  for (const status of ['PENDING', 'CANCELLED']) assert.equal(treatmentState({ ...order, status }, now), 'inactive');
  assert.equal(treatmentState({ ...order, tracking: null }, now), 'inactive');
  assert.equal(treatmentState({ ...order, tracking: { ...tracking, activatedAt: '2026-12-17T00:00:00Z' } }, now), 'inactive');
  assert.equal(treatmentState({ ...order, tracking: { ...tracking, expiresAt: null } }, now), 'active');
  assert.equal(treatmentState({ ...order, tracking: { ...tracking, usedSessions: 8 } }, now), 'exhausted');
  assert.equal(treatmentState(order, Date.parse(tracking.expiresAt)), 'expired');
  assert.equal(treatmentState({ ...order, tracking: { ...tracking, expiresAt: 'unknown' } }, now), 'expired');
});

test('booking selects a single matching real service ID and never falls back to another service', () => {
  const selected = { name: 'Chăm sóc da cơ bản', category: 'Chăm sóc da' };
  const services = [
    { id: '7', title: 'Massage thư giãn', categoryLabel: 'Massage' },
    { id: '42', title: ' CHĂM SÓC DA CƠ BẢN ', categoryLabel: 'Chăm sóc da' },
  ];
  assert.equal(linkedBookingHref(selected, services), '/dat-lich?service=42');
  assert.equal(linkedBookingHref(selected, services.slice(0, 1)), null);
  assert.equal(linkedBookingHref(selected, [...services, { ...services[1], id: '43' }]), null);
  assert.equal(linkedBookingHref(null, services), null);
});

test('only the fixture owner can see their orders', () => {
  const orders = [{ id: 'DG-0001', customerId: 1 }, { id: 'DG-0002', customerId: 101 }];
  assert.deepEqual(customerCounterOrders(orders, 101), [orders[1]]);
  assert.deepEqual(customerCounterOrders(orders, 200), []);
});

test('order listing and detail are customer-only login destinations', () => {
  const detail = customerOrderPath('DG-0002');
  assert.deepEqual(matchCustomerOrders(customerOrdersPath), { kind: 'list' });
  assert.deepEqual(matchCustomerOrders(detail), { kind: 'detail', id: 'DG-0002' });
  assert.equal(treatmentAnchor('DG-0002'), 'lieu-trinh-DG-0002');
  assert.equal(matchCustomerOrders('/nhan-vien/don-hang/DG-0002'), null);
  for (const path of [customerOrdersPath, detail]) {
    assert.equal(loginDestination(path, 'CUSTOMER'), path);
    assert.equal(loginDestination(path, 'STAFF'), '/nhan-vien');
    assert.equal(loginDestination(path, 'ADMIN'), '/quan-tri/tai-khoan');
  }
});
