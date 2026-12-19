import test from 'node:test';
import assert from 'node:assert/strict';
import { findCustomers, filterOrders, prepareOrder, recordPayment } from '../src/features/staff-orders/orders.ts';
import { createStaffOrderPath, matchStaffOrders, staffOrderPath, staffOrdersPath } from '../src/features/staff-orders/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';

const customers = [
  { id: 1, fullName: 'Nguyễn An', email: 'an@example.test', phone: '0900000000', active: true },
  { id: 2, fullName: 'Đặng Hoa', email: 'hoa@example.test', phone: '0900000001', active: false },
];
const packages = [{ id: 'an-nhien', name: 'An nhiên', sessions: 5, priceValue: 1990000 }];
const createdAt = '2026-12-16T02:00:00Z';
const paidAt = '2026-12-16T02:05:00Z';
const create = (orders = []) => prepareOrder(orders, customers, packages, 1, 'an-nhien', createdAt);

test('customer search matches names with or without marks, email and phone', () => {
  for (const query of [' NGUYEN AN ', 'AN@', '0900000000']) {
    assert.deepEqual(findCustomers(customers, query), [customers[0]]);
  }
  assert.deepEqual(findCustomers(customers, 'dang hoa'), []);
});

test('creating an order requires an eligible customer and a known package and snapshots its price and sessions', () => {
  for (const id of [null, 2, 99]) assert.throws(() => prepareOrder([], customers, packages, id, 'an-nhien', createdAt), /chọn khách hàng/);
  assert.throws(() => prepareOrder([], customers, packages, 1, '', createdAt), /chọn gói/);
  const order = create();
  assert.deepEqual(order, { id: 'DG-0001', customerId: 1, package: packages[0], createdAt, status: 'PENDING' });
  assert.notEqual(order.package, packages[0]);
  assert.equal(create([order, { ...order, id: 'DG-0009' }]).id, 'DG-0010');
});

test('orders are searchable by code or customer with a combined status filter', () => {
  const order = create();
  const paid = { ...create([order]), status: 'PAID', payment: { method: 'CASH', recordedAt: paidAt } };
  const cancelled = { ...create([order, paid]), status: 'CANCELLED', customerId: 2 };
  const list = [order, paid, cancelled];
  assert.deepEqual(filterOrders(list, customers, 'nguyen', 'PAID'), [paid]);
  assert.deepEqual(filterOrders(list, customers, 'dg-0003', 'ALL'), [cancelled]);
  assert.deepEqual(filterOrders(list, customers, 'dang hoa', 'CANCELLED'), [cancelled]);
  assert.deepEqual(filterOrders(list, customers, 'Hoa', 'PENDING'), []);
});

test('counter payment changes only a pending order and cannot be repeated', () => {
  const order = create();
  const cancelled = { ...create([order]), status: 'CANCELLED' };
  assert.throws(() => recordPayment([order], order.id, '', paidAt), /chọn phương thức/);
  assert.throws(() => recordPayment([cancelled], cancelled.id, 'CASH', paidAt), /đang chờ/);
  assert.throws(() => recordPayment([order], 'missing', 'CASH', paidAt), /Không tìm thấy/);
  const paid = recordPayment([order, cancelled], order.id, 'TRANSFER', paidAt);
  assert.deepEqual(paid[0], { ...order, status: 'PAID', payment: { method: 'TRANSFER', recordedAt: paidAt } });
  assert.equal(paid[1], cancelled);
  assert.equal(order.status, 'PENDING');
  assert.throws(() => recordPayment(paid, order.id, 'CASH', paidAt), /đang chờ/);
});

test('staff order routes are recognized and only allowed as a login destination for Staff', () => {
  assert.deepEqual(matchStaffOrders(staffOrdersPath), { kind: 'list' });
  assert.deepEqual(matchStaffOrders(createStaffOrderPath), { kind: 'create' });
  assert.deepEqual(matchStaffOrders(staffOrderPath('DG-0001')), { kind: 'detail', id: 'DG-0001' });
  const pay = staffOrderPath('DG-0001', 'thanh-toan');
  assert.deepEqual(matchStaffOrders(pay), { kind: 'thanh-toan', id: 'DG-0001' });
  assert.deepEqual(matchStaffOrders(staffOrderPath('DG-0001', 'ket-qua')), { kind: 'ket-qua', id: 'DG-0001' });
  assert.equal(matchStaffOrders(`${pay}/invalid`), null);
  assert.equal(loginDestination(`${pay}?return=orders`, 'STAFF'), `${pay}?return=orders`);
  assert.equal(loginDestination(pay, 'CUSTOMER'), '/ho-so');
  assert.equal(loginDestination(pay, 'ADMIN'), '/quan-tri/tai-khoan');
  assert.equal(loginDestination(null, 'STAFF'), '/nhan-vien');
});
