import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../src/services/apiClient.ts';
import { canCreatePackageOrder, createCounterPayment, filterOrderPage } from '../src/features/staff-orders/orders.ts';
import { createStaffOrderPath, matchStaffOrders, staffOrderPath, staffOrdersPath } from '../src/features/staff-orders/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';

const customer = { id: 7, name: 'Nguyễn An', email: 'an@example.test', phone: null };
const selected = { id: 19, name: 'An nhiên', sessions: 5, price: '1990000.00' };
const order = { id: 12, code: 'DH-0001', customer, status: 'PENDING', payment: null };
const paid = { ...order, status: 'CONFIRMED', payment: { method: 'TRANSFER', paidAt: '2026-12-16T09:05:00+07:00' } };

test('package creation requires a real numeric customer and package selection', () => {
  assert.equal(canCreatePackageOrder(customer, selected), true);
  for (const invalid of [null, { ...customer, id: 0 }, { ...customer, id: '7' }]) {
    assert.equal(canCreatePackageOrder(invalid, selected), false);
  }
  assert.equal(canCreatePackageOrder(customer, null), false);
  assert.equal(canCreatePackageOrder(customer, { ...selected, id: 'an-nhien' }), false);
});

test('search only matches orders on the loaded page by real code or accent-insensitive customer name', () => {
  const second = { ...order, id: 13, code: 'DH-0002', customer: { ...customer, name: 'Đặng Hoa' } };
  assert.deepEqual(filterOrderPage([order, second], ' NGUYEN AN '), [order]);
  assert.deepEqual(filterOrderPage([order, second], 'dh-0002'), [second]);
  assert.deepEqual(filterOrderPage([order], 'dang hoa'), []);
  assert.deepEqual(filterOrderPage([order, second], ' '), [order, second]);
  const booking = { ...second, code: 'DH-B-bookingFixture' };
  assert.deepEqual(filterOrderPage([order, booking], 'dh-b-000013'), [booking]);
  assert.deepEqual(filterOrderPage([order, booking], 'dh-b-bookingfixture'), [booking]);
});

test('closed and already recorded orders cannot be paid; pending submission deduplicates even with a stale caller', async () => {
  let resolve;
  let posts = 0;
  const flow = createCounterPayment({
    confirmPayment(id, method) {
      assert.equal(id, 12);
      assert.equal(method, 'TRANSFER');
      posts++;
      return new Promise(done => { resolve = done; });
    },
    detail: () => assert.fail('Successful submission needs no detail request'),
  });
  for (const closed of [{ ...order, status: 'CANCELLED' }, paid, { ...order, payment: paid.payment }]) {
    assert.deepEqual(await flow.submit(closed, 'TRANSFER'), { kind: 'ignored' });
  }
  const submission = flow.submit(order, 'TRANSFER');
  assert.deepEqual(await flow.submit(order, 'TRANSFER'), { kind: 'ignored' });
  resolve({ ...paid, emailResult: 'FAILED' });
  assert.deepEqual(await submission, { kind: 'paid', order: { ...paid, emailResult: 'FAILED' } });
  assert.deepEqual(await flow.submit(order, 'TRANSFER'), { kind: 'ignored' });
  assert.equal(posts, 1);
});

test('network failure or conflict checks the backend before any repeat payment', async () => {
  for (const error of [new ApiError(0, 'NETWORK_ERROR'), new ApiError(0, 'TIMEOUT'), new ApiError(409, 'CONFLICT'), new ApiError(500, 'INTERNAL_ERROR')]) {
    const calls = [];
    let saved;
    const flow = createCounterPayment({
      async confirmPayment() { calls.push('POST'); throw error; },
      async detail(id) {
        assert.equal(id, 12);
        calls.push('GET');
        if (!saved) throw new ApiError(0, 'NETWORK_ERROR');
        return saved;
      },
    });
    assert.equal((await flow.submit(order, 'TRANSFER')).kind, 'unverified');
    assert.equal((await flow.submit(order, 'TRANSFER')).kind, 'ignored');
    assert.deepEqual(calls, ['POST', 'GET']);
    saved = paid;
    assert.deepEqual(await flow.check(order.id), { kind: 'checked', order: paid });
    assert.equal((await flow.submit(order, 'TRANSFER')).kind, 'ignored');
    assert.deepEqual(calls, ['POST', 'GET', 'GET']);
  }
});

test('a fresh pending read enables explicit retry without replaying POST automatically', async () => {
  let posts = 0;
  const flow = createCounterPayment({
    async confirmPayment() {
      if (++posts === 1) throw new ApiError(0, 'TIMEOUT');
      return { ...paid, emailResult: 'SENT' };
    },
    async detail() { return order; },
  });
  assert.deepEqual(await flow.submit(order, 'TRANSFER'), { kind: 'checked', order });
  assert.equal(posts, 1);
  assert.equal((await flow.submit(order, 'TRANSFER')).kind, 'paid');
  assert.equal(posts, 2);
});

test('staff order routes are recognized and only allowed as a login destination for Staff', () => {
  assert.deepEqual(matchStaffOrders(staffOrdersPath), { kind: 'list' });
  assert.deepEqual(matchStaffOrders(createStaffOrderPath), { kind: 'create' });
  assert.deepEqual(matchStaffOrders(staffOrderPath(12)), { kind: 'detail', id: '12' });
  const pay = staffOrderPath(12, 'thanh-toan');
  assert.deepEqual(matchStaffOrders(pay), { kind: 'thanh-toan', id: '12' });
  assert.deepEqual(matchStaffOrders(staffOrderPath(12, 'ket-qua')), { kind: 'ket-qua', id: '12' });
  assert.equal(matchStaffOrders(`${pay}/invalid`), null);
  assert.equal(loginDestination(`${pay}?return=orders`, 'STAFF'), `${pay}?return=orders`);
  assert.equal(loginDestination(pay, 'CUSTOMER'), '/ho-so');
  assert.equal(loginDestination(pay, 'ADMIN'), '/quan-tri/tai-khoan');
  assert.equal(loginDestination(null, 'STAFF'), '/nhan-vien');
});
