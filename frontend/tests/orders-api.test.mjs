import test from 'node:test';
import assert from 'node:assert/strict';
import { createApiClient } from '../src/services/apiClient.ts';
import { createOrdersApi, orderIdFromPath } from '../src/features/orders/orders.api.ts';
import { displayOrderCode, formatOrderDate, formatOrderPrice, orderErrorMessage } from '../src/features/orders/orderPresentation.ts';

const item = {
  ctdh_id: 41, dichvu_id: 5, goi_id: 9, ten_hang_muc: 'Gói An nhiên', don_gia: '1250000.50',
  tong_so_buoi: 5, thoi_luong: 60, ngay_kich_hoat: null, ngay_het_han: null,
};
const pending = {
  donhang_id: 12, ma_don_hang: 'DH-TEST-12', trang_thai: 'PENDING', tong_tien: '1250000.50',
  ngay_tao: '2026-12-16 09:00:00',
  khach_hang: { user_id: 7, ho_ten: 'Nguyễn An', email: 'an@example.test', sdt: null },
  chi_tiet: [item],
};
const confirmed = {
  ...pending, trang_thai: 'CONFIRMED',
  chi_tiet: [{ ...item, ngay_kich_hoat: '2026-12-16 09:05:00', ngay_het_han: '2027-03-16 09:05:00' }],
};
const payment = method => ({ phuong_thuc: method, ngay_thanh_toan: '2026-12-16 09:05:00' });
const success = (data, status = 200, extra = {}) => Response.json({ success: true, message: 'Thành công', data, ...extra }, { status });
const mockApi = (fetcher, timeoutMs) => createOrdersApi(createApiClient({ baseUrl: 'https://spa.test/api', fetcher, timeoutMs }));

test('booking orders display their numeric ID with a fixed prefix and retain the API code', async () => {
  const bookingCode = 'DH-B-exampleCodeFromBookingOrder';
  const api = mockApi(async () => success({ ...pending, ma_don_hang: bookingCode, thanh_toan: null }));
  const order = await api.detail(12);
  assert.equal(displayOrderCode(order), 'DH-B-000012');
  assert.equal(order.code, bookingCode);
  assert.equal(displayOrderCode({ id: 1234567, code: bookingCode }), 'DH-B-1234567');
  assert.equal(displayOrderCode({ id: 12, code: 'DH20261208-A1B2C3' }), 'DH20261208-A1B2C3');
});

test('Staff lists the requested page with server filters, then reads payment information from detail', async () => {
  const api = mockApi(async raw => {
    const url = new URL(raw);
    if (url.pathname === '/api/orders/12') return success({ ...confirmed, thanh_toan: payment('TRANSFER') });
    assert.equal(url.pathname, '/api/orders');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      page: '2', limit: '10', trang_thai: 'CONFIRMED', tu_ngay: '2026-12-01', den_ngay: '2026-12-31', search: 'Nguyễn An', user_id: '7',
    });
    return success({ items: [confirmed], page: 2, limit: 10, total: 11 });
  });
  const { items: [order], ...page } = await api.list('staff', {
    page: 2, status: 'CONFIRMED', from: '2026-12-01', to: '2026-12-31', search: '  Nguyễn   An ', customerId: 7,
  });
  assert.deepEqual(page, { page: 2, limit: 10, total: 11 });
  assert.equal(order.id, 12);
  assert.equal(order.code, 'DH-TEST-12');
  assert.equal(order.customer.phone, null);
  assert.equal(order.status, 'CONFIRMED');
  assert.equal(order.createdAt, '2026-12-16T09:00:00+07:00');
  assert.equal(formatOrderPrice(order.total), '1.250.000,5 đ');
  assert.match(formatOrderDate(order.createdAt), /09:00|9:00/);
  assert.equal('payment' in order, false);
  const detail = await api.detail(12);
  assert.deepEqual(detail.payment, { method: 'TRANSFER', paidAt: '2026-12-16T09:05:00+07:00' });
  assert.equal(detail.items[0].expiresAt, '2027-03-16T09:05:00+07:00');
  assert.equal('emailResult' in detail, false);
});

test('customer lookup sends the entered search and maps only contact fields', async () => {
  const api = mockApi(async (raw, { credentials, headers }) => {
    const url = new URL(raw);
    assert.equal(url.pathname, '/api/orders/customers');
    assert.deepEqual(Object.fromEntries(url.searchParams), { limit: '20', search: 'an@example.test' });
    assert.equal(credentials, 'include');
    assert.equal(headers['X-CSRF-Token'], undefined);
    return success([{ ...pending.khach_hang, role: 'CUSTOMER' }]);
  });
  assert.deepEqual(await api.searchCustomers(' an@example.test '), [{ id: 7, name: 'Nguyễn An', email: 'an@example.test', phone: null }]);
  await assert.rejects(mockApi(async () => success([{ ...pending.khach_hang, user_id: 0 }])).searchCustomers('An'), { code: 'INVALID_RESPONSE' });
});

test('sellable packages use public catalog pagination and numeric IDs', async () => {
  const api = mockApi(async raw => {
    assert.equal(new URL(raw).pathname, '/api/packages');
    assert.equal(new URL(raw).search, '?page=2&limit=12');
    return success([{
      goi_id: 9, ten_goi: 'An nhiên', ten_danh_muc: 'Massage', don_gia: '1250000.50', so_buoi: 5, thoi_luong: 60, thoi_han_ngay: 90,
    }], 200, { pagination: { page: 2, limit: 12, total: 13, total_pages: 2 } });
  });
  assert.deepEqual(await api.sellablePackages(2), {
    items: [{ id: 9, name: 'An nhiên', category: 'Massage', price: '1250000.50', sessions: 5, minutes: 60, validityDays: 90 }],
    page: 2, limit: 12, total: 13,
  });
});

test('creating an order uses validated IDs, existing cookie/CSRF client and server totals', async () => {
  const calls = [];
  const api = mockApi(async (raw, options) => {
    const path = new URL(raw).pathname;
    calls.push(path);
    if (path === '/api/auth/csrf') return success({ csrf_token: 'test-csrf' });
    assert.equal(path, '/api/orders/packages');
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'include');
    assert.equal(options.headers['X-CSRF-Token'], 'test-csrf');
    assert.deepEqual(JSON.parse(options.body), { customer_id: 7, goi_id: 9 });
    return success({ ...pending, thanh_toan: null }, 201);
  });
  for (const args of [[null, 9], [0, 9], ['7', 9], [7, 'an-nhien']]) {
    await assert.rejects(api.createPackage(...args), { status: 400, code: 'VALIDATION_ERROR' });
  }
  assert.deepEqual(calls, []);
  const order = await api.createPackage(7, 9);
  assert.deepEqual(calls, ['/api/auth/csrf', '/api/orders/packages']);
  assert.deepEqual([order.id, order.code, order.total, order.status, order.payment], [12, 'DH-TEST-12', '1250000.50', 'PENDING', null]);
});

test('counter payment handles CASH and TRANSFER and preserves each backend email result', async () => {
  for (const [method, emailResult] of [['CASH', 'SENT'], ['TRANSFER', 'FAILED'], ['TRANSFER', 'DISABLED'], ['CASH', 'NOT_APPLICABLE']]) {
    let count = 0;
    const api = mockApi(async (raw, options) => {
      const path = new URL(raw).pathname;
      if (path === '/api/auth/csrf') return success({ csrf_token: 'test-csrf' });
      count++;
      assert.equal(path, '/api/orders/12/confirm-payment');
      assert.equal(options.method, 'POST');
      assert.deepEqual(JSON.parse(options.body), { phuong_thuc: method });
      return success({ ...confirmed, thanh_toan: payment(method), email_xac_nhan: emailResult });
    });
    const result = await api.confirmPayment(12, method);
    assert.equal(result.status, 'CONFIRMED');
    assert.equal(result.emailResult, emailResult);
    assert.equal(result.payment.method, method);
    assert.equal(count, 1);
  }
});

test('Customer history uses only /orders/my and preserves empty pages; details go directly by numeric ID', async () => {
  const api = mockApi(async raw => {
    const url = new URL(raw);
    if (url.pathname === '/api/orders/12') return success({ ...pending, thanh_toan: null });
    assert.equal(url.pathname, '/api/orders/my');
    assert.deepEqual(Object.fromEntries(url.searchParams), { page: '1', limit: '10', trang_thai: 'CANCELLED' });
    return success({ items: [], page: 1, limit: 10, total: 0 });
  });
  const empty = await api.list('customer', { page: 1, status: 'CANCELLED', customerId: 8, search: 'An' });
  assert.deepEqual(empty, { items: [], page: 1, limit: 10, total: 0 });
  const detail = await api.detail(orderIdFromPath('12'));
  assert.equal(detail.customer.id, 7);
  assert.equal(detail.payment, null);
  for (const id of ['DH-TEST-12', '12e1', '2147483648', '0']) assert.throws(() => orderIdFromPath(id), { status: 404 });
});

test('purchased packages cross history pages using line IDs, skip service-only items and keep session counts unknown', async () => {
  const pages = [];
  const api = mockApi(async raw => {
    const url = new URL(raw);
    const page = Number(url.searchParams.get('page'));
    pages.push(page);
    assert.equal(url.pathname, '/api/orders/my');
    assert.equal(url.searchParams.get('trang_thai'), 'CONFIRMED');
    assert.equal(url.searchParams.get('limit'), '50');
    const orders = page === 1 ? [
      confirmed,
      ...Array.from({ length: 49 }, (_, index) => ({
        ...confirmed, donhang_id: 100 + index, chi_tiet: [{ ...item, ctdh_id: 100 + index, goi_id: null, tong_so_buoi: 1 }],
      })),
    ] : [{ ...confirmed, donhang_id: 13, chi_tiet: [{
      ...confirmed.chi_tiet[0], ctdh_id: 42, ten_dich_vu: 'Massage', so_buoi_da_dung: 0, so_buoi_da_dat: 2, so_buoi_con_lai: 3,
    }] }];
    return success({ items: orders, page, limit: 50, total: 51 });
  });
  const result = await api.purchasedPackages(() => true);
  assert.deepEqual(pages, [1, 2]);
  assert.deepEqual(result.map(({ orderId, item }) => [orderId, item.id, item.packageId, item.totalSessions]), [[12, 41, 9, 5], [13, 42, 9, 5]]);
  assert.equal(result[0].item.progress, null);
  assert.equal(result[0].item.serviceName, null);
  assert.equal(result[1].item.serviceName, 'Massage');
  assert.deepEqual(result[1].item.progress, { usedSessions: 0, bookedSessions: 2, remainingSessions: 3 });
});

test('detail keeps missing session counts unknown and rejects a negative count', async () => {
  const read = patch => mockApi(async () => success({
    ...confirmed, thanh_toan: payment('CASH'), chi_tiet: [{ ...item, ...patch }],
  })).detail(12);
  assert.equal((await read({ so_buoi_da_dung: 2, so_buoi_da_dat: 1 })).items[0].progress, null);
  await assert.rejects(read({ so_buoi_da_dung: -1, so_buoi_da_dat: 1, so_buoi_con_lai: 5 }), { code: 'INVALID_RESPONSE' });
});

test('HTTP 400/401/403/404/409/500, network and timeout remain distinguishable and messages are sanitized', async () => {
  const cases = [[400, 'VALIDATION_ERROR'], [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'], [404, 'NOT_FOUND'], [409, 'CONFLICT'], [500, 'INTERNAL_ERROR']];
  for (const [status, code] of cases) {
    const api = mockApi(async () => Response.json({ success: false, code, message: 'private diagnostic' }, { status }));
    await assert.rejects(api.detail(12), error => {
      assert.equal(error.status, status);
      assert.equal(error.code, code);
      assert.doesNotMatch(orderErrorMessage(error), /private diagnostic|INTERNAL_ERROR/);
      return true;
    });
  }
  await assert.rejects(mockApi(async () => { throw new Error('offline'); }).detail(12), { code: 'NETWORK_ERROR' });
  const slow = mockApi((_raw, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }), 5);
  await assert.rejects(slow.detail(12), { code: 'TIMEOUT' });
});

test('unknown state, absent money or a mismatched ID is never accepted as a valid detail', async () => {
  for (const patch of [{ trang_thai: 'PAID' }, { tong_tien: null }, { donhang_id: 99 }]) {
    const api = mockApi(async () => success({ ...pending, thanh_toan: null, ...patch }));
    await assert.rejects(api.detail(12), { code: 'INVALID_RESPONSE' });
  }
});

test('cancelling a pending package order sends POST /orders/:id/cancel with trimmed ly_do_huy and validates inputs', async () => {
  const calls = [];
  const api = mockApi(async (raw, options) => {
    const path = new URL(raw).pathname;
    if (path === '/api/auth/csrf') return success({ csrf_token: 'csrf-cancel' });
    calls.push({ path, method: options.method, headers: options.headers, body: JSON.parse(options.body) });
    return success({ ...pending, trang_thai: 'CANCELLED', ly_do_huy: 'Khách đổi ý', thanh_toan: null });
  });

  await assert.rejects(api.cancel(0, 'Khách đổi ý'), { status: 400, code: 'VALIDATION_ERROR' });
  await assert.rejects(api.cancel(12, '   '), { status: 400, code: 'VALIDATION_ERROR' });
  await assert.rejects(api.cancel(12, 'x'.repeat(501)), { status: 400, code: 'VALIDATION_ERROR' });
  assert.equal(calls.length, 0);

  const cancelled = await api.cancel(12, '  Khách đổi ý  ');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, '/api/orders/12/cancel');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers['X-CSRF-Token'], 'csrf-cancel');
  assert.deepEqual(calls[0].body, { ly_do_huy: 'Khách đổi ý' });
  assert.equal(cancelled.status, 'CANCELLED');
  assert.equal(cancelled.cancellationReason, 'Khách đổi ý');

  await assert.rejects(
    mockApi(async raw => new URL(raw).pathname === '/api/auth/csrf'
      ? success({ csrf_token: 'csrf-cancel' })
      : success({ ...pending, trang_thai: 'PENDING', thanh_toan: null })).cancel(12, 'Khách đổi ý'),
    { code: 'INVALID_RESPONSE' },
  );
});
