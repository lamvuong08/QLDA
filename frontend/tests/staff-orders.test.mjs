import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, createApiClient } from '../src/services/apiClient.ts';
import { apiDateTime, confirmCounterPayment, counterOrdersPath, createPackageOrder, getOrder, listCounterOrders, listMyOrders, listSellablePackages, orderErrorMessage, parseOrder, searchCustomers } from '../src/features/staff-orders/orders.api.ts';
import { createStaffOrderPath, matchStaffOrders, staffOrderPath, staffOrdersPath } from '../src/features/staff-orders/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';

// QLDA-52: order API adapter (fake fetch, no backend).
const line = { ctdh_id: 3, donhang_id: 9, dichvu_id: 4, ten_dich_vu: 'Massage thư giãn', goi_id: 2, ten_hang_muc: 'Gói 5 buổi', don_gia: '1250000.00', tong_so_buoi: 5,
  thoi_luong: 60, thoi_han_ngay: 90, ngay_kich_hoat: '2026-12-20 09:00:00', ngay_het_han: '2027-03-20 09:00:00', so_buoi_da_dung: 2, so_buoi_da_dat: 1, so_buoi_con_lai: 2 };
const row = { donhang_id: 9, ma_don_hang: 'DH20261220-ABC123', user_id: 5, tong_tien: '1250000.00', trang_thai: 'CONFIRMED', ngay_tao: '2026-12-20 08:55:00',
  ngay_xac_nhan: '2026-12-20 09:00:00', ly_do_huy: null, ghi_chu: null, khach_hang: { user_id: 5, ho_ten: 'Nguyễn An', email: 'an@example.test', sdt: null },
  chi_tiet: [line], thanh_toan: { ma_thanh_toan: 'TT20261220-AAAAAA', so_tien: '1250000.00', phuong_thuc: 'CASH', nhanvien_id: 9, ngay_thanh_toan: '2026-12-20 09:00:00', ghi_chu: null } };
const ok = (data, status = 200) => Response.json({ success: true, data, message: 'Thành công' }, { status });
function fakeApi(handler) {
  const calls = [];
  const request = createApiClient({ baseUrl: '/api', fetcher: async (url, init) => {
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : undefined });
    return url.endsWith('/auth/csrf') ? ok({ csrf_token: 'csrf' }) : handler(url, init);
  } });
  return { request, calls };
}

test('orders are mapped through an allowlist: CONFIRMED shows as PAID, times in Vietnam, session counts kept', () => {
  const order = parseOrder({ ...row, password_hash: 'x' });
  assert.deepEqual(order, {
    id: '9', code: 'DH20261220-ABC123', status: 'PAID', totalValue: 1250000, createdAt: '2026-12-20T08:55:00+07:00',
    customer: { id: 5, fullName: 'Nguyễn An', email: 'an@example.test', phone: '' },
    payment: { method: 'CASH', recordedAt: '2026-12-20T09:00:00+07:00', code: 'TT20261220-AAAAAA' },
    item: { name: 'Gói 5 buổi', isPackage: true, sessions: 5, priceValue: 1250000, minutesPerSession: 60, serviceId: '4', serviceName: 'Massage thư giãn',
      usedSessions: 2, bookedSessions: 1, remainingSessions: 2, activatedAt: '2026-12-20T09:00:00+07:00', expiresAt: '2027-03-20T09:00:00+07:00' },
  });
  assert.equal(parseOrder({ ...row, thanh_toan: null, trang_thai: 'PENDING', chi_tiet: [{ ...line, goi_id: null }] }).item.isPackage, false);
  assert.equal(parseOrder({ ...row, email_xac_nhan: 'SENT' }).emailStatus, 'SENT');
  for (const bad of [{ ...row, trang_thai: 'PAID' }, { ...row, chi_tiet: [] }, { ...row, tong_tien: 5 }, { ...row, chi_tiet: [{ ...line, so_buoi_da_dung: -1 }] }, { ...row, khach_hang: null }]) {
    assert.throws(() => parseOrder(bad), { code: 'INVALID_RESPONSE' });
  }
  assert.equal(apiDateTime('2026-12-20T08:00:00Z'), null);
});

test('counter list query: search, PAID→CONFIRMED and paging; GETs carry no CSRF', async () => {
  assert.equal(counterOrdersPath({ search: '  Nguyễn   An ', status: 'PAID', page: 2 }), '/orders?search=Nguy%E1%BB%85n+An&trang_thai=CONFIRMED&page=2&limit=20');
  assert.equal(counterOrdersPath({}), '/orders?page=1&limit=20');
  const { request, calls } = fakeApi(url => /\/orders\/\d+$/.test(url) ? ok(row) : ok({ items: [row], page: 1, limit: 20, total: 21 }));
  const page = await listCounterOrders({ status: 'ALL' }, request);
  assert.deepEqual([page.total, page.totalPages, page.orders[0].code], [21, 2, 'DH20261220-ABC123']);
  assert.equal(calls[0].init.headers['X-CSRF-Token'], undefined);
  await listMyOrders(request); assert.equal(calls[1].url, '/api/orders/my?limit=50');
  await getOrder('9', request); assert.equal(calls[2].url, '/api/orders/9');
  await assert.rejects(getOrder('DG-0001', request), { status: 404 });
});

test('customer lookup and packages on sale', async () => {
  const { request, calls } = fakeApi(url => url.includes('/orders/customers')
    ? ok([{ user_id: 5, ho_ten: 'Nguyễn An', email: 'an@example.test', sdt: '0901234567' }])
    : ok([{ goi_id: 2, ten_goi: 'Gói 5 buổi', so_buoi: 5, don_gia: '1250000.00', ten_dich_vu: 'Massage', ten_danh_muc: 'Massage', dichvu_id: 4 }]));
  assert.deepEqual(await searchCustomers(' an@ ', request), [{ id: 5, fullName: 'Nguyễn An', email: 'an@example.test', phone: '0901234567' }]);
  assert.equal(calls[0].url, '/api/orders/customers?search=an%40');
  await searchCustomers('', request); assert.equal(calls[1].url, '/api/orders/customers?');
  assert.deepEqual(await listSellablePackages(request), [{ id: '2', name: 'Gói 5 buổi', sessions: 5, priceValue: 1250000, serviceName: 'Massage', categoryName: 'Massage' }]);
});

test('selling and recording payment POST with CSRF; the email outcome is kept', async () => {
  const { request, calls } = fakeApi(url => url.endsWith('/orders/packages') ? ok({ ...row, trang_thai: 'PENDING', thanh_toan: null }, 201) : ok({ ...row, email_xac_nhan: 'FAILED' }));
  const order = await createPackageOrder(5, '2', request);
  assert.equal(order.status, 'PENDING');
  assert.deepEqual(calls[1].body, { customer_id: 5, goi_id: 2 }); assert.equal(calls[1].init.headers['X-CSRF-Token'], 'csrf');
  const paid = await confirmCounterPayment('9', 'TRANSFER', request);
  assert.equal(calls[3].url, '/api/orders/9/confirm-payment'); assert.deepEqual(calls[3].body, { phuong_thuc: 'TRANSFER' });
  assert.equal(paid.emailStatus, 'FAILED');
});

test('order errors become Vietnamese messages without server details', () => {
  assert.match(orderErrorMessage(new ApiError(409, 'CONFLICT')), /không còn ở trạng thái chờ/);
  assert.match(orderErrorMessage(new ApiError(403, 'FORBIDDEN')), /không có quyền/);
  assert.match(orderErrorMessage(new ApiError(403, 'CSRF_INVALID')), /tải lại trang/);
  assert.match(orderErrorMessage(new Error('SQL secret')), /Đã có lỗi/);
});

test('staff order routes are recognized and only allowed as a login destination for Staff', () => {
  assert.deepEqual(matchStaffOrders(staffOrdersPath), { kind: 'list' });
  assert.deepEqual(matchStaffOrders(createStaffOrderPath), { kind: 'create' });
  assert.deepEqual(matchStaffOrders(staffOrderPath('9')), { kind: 'detail', id: '9' });
  const pay = staffOrderPath('9', 'thanh-toan');
  assert.deepEqual(matchStaffOrders(pay), { kind: 'thanh-toan', id: '9' });
  assert.deepEqual(matchStaffOrders(staffOrderPath('9', 'ket-qua')), { kind: 'ket-qua', id: '9' });
  assert.equal(matchStaffOrders(`${pay}/invalid`), null);
  assert.equal(loginDestination(`${pay}?return=orders`, 'STAFF'), `${pay}?return=orders`);
  assert.equal(loginDestination(pay, 'CUSTOMER'), '/ho-so');
  assert.equal(loginDestination(pay, 'ADMIN'), '/quan-tri/tai-khoan');
  assert.equal(loginDestination(null, 'STAFF'), '/nhan-vien');
});
