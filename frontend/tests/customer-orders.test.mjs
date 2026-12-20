import assert from 'node:assert/strict';
import test from 'node:test';
import { linkedBookingHref, toCustomerOrder, treatmentProgress, treatmentState } from '../src/features/customer-orders/model.ts';
import { customerOrderPath, customerOrdersPath, matchCustomerOrders, treatmentAnchor } from '../src/features/customer-orders/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';

const now = Date.parse('2026-12-16T00:00:00Z');
const tracking = { activatedAt: '2026-12-10T00:00:00Z', expiresAt: '2026-12-18T00:00:00Z', usedSessions: 2 };
const order = { status: 'PAID', totalSessions: 5, tracking };

test('progress clamps used counts and invalid totals to valid session counts', () => {
  assert.deepEqual(treatmentProgress(5, 2), { total: 5, used: 2, booked: 0, remaining: 3 });
  assert.deepEqual(treatmentProgress(5, 2, 1), { total: 5, used: 2, booked: 1, remaining: 2 });
  assert.deepEqual(treatmentProgress(5, 4, 3), { total: 5, used: 4, booked: 1, remaining: 0 });
  assert.deepEqual(treatmentProgress(5, -2), { total: 5, used: 0, booked: 0, remaining: 5 });
  assert.deepEqual(treatmentProgress(5, 99), { total: 5, used: 5, booked: 0, remaining: 0 });
  assert.deepEqual(treatmentProgress(NaN, 2), { total: 0, used: 0, booked: 0, remaining: 0 });
});

test('only a paid, activated, valid treatment with remaining sessions is bookable', () => {
  assert.equal(treatmentState(order, now), 'active');
  for (const status of ['PENDING', 'CANCELLED']) assert.equal(treatmentState({ ...order, status }, now), 'inactive');
  assert.equal(treatmentState({ ...order, tracking: null }, now), 'inactive');
  assert.equal(treatmentState({ ...order, tracking: { ...tracking, activatedAt: '2026-12-17T00:00:00Z' } }, now), 'inactive');
  assert.equal(treatmentState({ ...order, tracking: { ...tracking, expiresAt: null } }, now), 'active');
  assert.equal(treatmentState({ ...order, tracking: { ...tracking, usedSessions: 8 } }, now), 'exhausted');
  // All remaining sessions already booked: nothing left to book.
  assert.equal(treatmentState({ ...order, tracking: { ...tracking, usedSessions: 2, bookedSessions: 3 } }, now), 'exhausted');
  assert.equal(treatmentState(order, Date.parse(tracking.expiresAt)), 'expired');
  assert.equal(treatmentState({ ...order, tracking: { ...tracking, expiresAt: 'unknown' } }, now), 'expired');
});

test('booking links to the package service by real ID only while it is on sale', () => {
  const services = [{ id: '7' }, { id: '42' }];
  assert.equal(linkedBookingHref({ id: '42', name: 'Chăm sóc da' }, services), '/dat-lich?service=42');
  assert.equal(linkedBookingHref({ id: '43', name: 'Ẩn' }, services), null);
  assert.equal(linkedBookingHref({ id: 'massage', name: 'Slug' }, [{ id: 'massage' }]), null);
  assert.equal(linkedBookingHref(null, services), null);
});

test('API orders become customer orders with tracking only once activated', () => {
  const item = { name: 'Gói 5 buổi', isPackage: true, sessions: 5, priceValue: 1, minutesPerSession: 60, serviceId: '4', serviceName: 'Massage',
    usedSessions: 1, bookedSessions: 2, remainingSessions: 2, activatedAt: '2026-12-20T09:00:00+07:00', expiresAt: '2027-03-20T09:00:00+07:00' };
  const paid = toCustomerOrder({ id: '9', code: 'DH1', status: 'PAID', totalValue: 1250000, createdAt: '', customer: {}, payment: null, item });
  assert.deepEqual([paid.code, paid.isPackage, paid.totalSessions, paid.linkedService, paid.tracking.usedSessions, paid.tracking.bookedSessions],
    ['DH1', true, 5, { id: '4', name: 'Massage' }, 1, 2]);
  assert.equal(toCustomerOrder({ id: '9', code: 'DH1', status: 'PENDING', totalValue: 1, item: { ...item, activatedAt: null } }).tracking, null);
});

test('order listing and detail are customer-only login destinations', () => {
  const detail = customerOrderPath('9');
  assert.deepEqual(matchCustomerOrders(customerOrdersPath), { kind: 'list' });
  assert.deepEqual(matchCustomerOrders(detail), { kind: 'detail', id: '9' });
  assert.equal(treatmentAnchor('9'), 'lieu-trinh-9');
  assert.equal(matchCustomerOrders('/nhan-vien/don-hang/9'), null);
  for (const path of [customerOrdersPath, detail]) {
    assert.equal(loginDestination(path, 'CUSTOMER'), path);
    assert.equal(loginDestination(path, 'STAFF'), '/nhan-vien');
    assert.equal(loginDestination(path, 'ADMIN'), '/quan-tri/tai-khoan');
  }
});
