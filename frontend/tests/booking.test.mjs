import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, createApiClient } from '../src/services/apiClient.ts';
import { bookingHref, displayDate, endTime, futureTimes, groupTimes, initialSelection, isDate, isFutureSlot, parseSelection, spaNow } from '../src/features/booking/model.ts';
import { bookingErrorMessage, bookingKey, bookingKeyStorage, clearBookingKey, createAppointment, getAppointment, getAvailableSlots, getBookableService, listBookableServices, parseAppointment, parseService } from '../src/features/booking/booking.api.ts';

const now = new Date('2026-12-11T03:15:00Z'); // 10:15 in Vietnam
const ids = ['7', '8', '9'];
const selection = { serviceId: '7', date: '2026-12-12', time: '09:00' };
const serviceRow = { dichvu_id: 7, danhmuc_id: 2, ten_danh_muc: 'Massage', ten_dich_vu: 'Massage thư giãn', mo_ta_ngan: 'x', don_gia: '450000.00', thoi_luong: 60, hinh_anh: null };
const appointmentRow = {
  id: 41, code: 'LH-abc', serviceId: 7, serviceName: 'Massage thư giãn', staffName: 'Nhân viên A', durationMinutes: 60, price: '450000.00',
  startAt: '2026-12-12T09:00:00+07:00', endAt: '2026-12-12T10:00:00+07:00', status: 'BOOKED', orderCode: 'DH-B-x', orderStatus: 'PENDING',
  paymentStatus: 'UNPAID', cancellationAllowed: true, cancellationReason: null,
};
const ok = (data, extra = {}, status = 200) => Response.json({ success: true, data, message: 'Thành công', ...extra }, { status });
function fakeApi(handler) {
  const calls = [];
  const request = createApiClient({ baseUrl: '/api', fetcher: async (url, init) => {
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : undefined });
    return url.endsWith('/auth/csrf') ? ok({ csrf_token: 'csrf' }) : handler(url, init);
  } });
  return { request, calls };
}
const memoryStorage = () => { const data = new Map(); return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) }; };

test('Vietnam dates and times are independent of the browser timezone', () => {
  assert.deepEqual(spaNow(now), { date: '2026-12-11', time: '10:15' });
  assert.deepEqual(spaNow(new Date('2026-12-11T17:30:00Z')), { date: '2026-12-12', time: '00:30' });
  assert.equal(displayDate('2026-12-11'), '11/12/2026');
  for (const date of ['2026-02-29', '2026-12-32', '2026-13-01', '2026-12-1', '', 'not-date']) assert.equal(isDate(date), false);
  assert.equal(isDate('2028-02-29'), true);
});

test('only future half-hour starts are offered, and stale server slots are dropped as time passes', () => {
  assert.equal(isFutureSlot('2026-12-11', '10:00', now), false);
  assert.equal(isFutureSlot('2026-12-11', '10:30', now), true);
  assert.equal(isFutureSlot('2026-12-10', '21:00', now), false);
  assert.equal(isFutureSlot('2026-12-12', '10:15', now), false);
  assert.deepEqual(futureTimes('2026-12-11', ['09:30', '10:30', '11:00'], now), ['10:30', '11:00']);
  assert.equal(isFutureSlot('2026-12-11', '10:30', new Date('2026-12-11T03:30:00Z')), false);
});

test('times are grouped into morning, afternoon and evening, skipping empty groups', () => {
  assert.deepEqual(groupTimes(['09:00', '11:30', '18:00']), [{ label: 'Buổi sáng', times: ['09:00', '11:30'] }, { label: 'Buổi tối', times: ['18:00'] }]);
  assert.deepEqual(groupTimes([]), []);
});

test('URL selection: real numeric IDs, today or later, well-formed time; unknown service falls back to the first', () => {
  assert.deepEqual(initialSelection(new URLSearchParams('service=8&date=2026-12-12&time=09%3A30'), ids, now), { serviceId: '8', date: '2026-12-12', time: '09:30' });
  assert.deepEqual(initialSelection(new URLSearchParams('service=massage&date=2026-12-01&time=9am'), ids, now), { serviceId: '7', date: '2026-12-11', time: '' });
  assert.equal(initialSelection(new URLSearchParams(), [], now).serviceId, '');
  const params = new URL(bookingHref('/dat-lich/xac-nhan', selection), 'https://example.com').searchParams;
  assert.deepEqual(parseSelection(params, now), selection);
  for (const query of ['', 'service=massage&date=2026-12-12&time=09%3A00', 'service=0&date=2026-12-12&time=09%3A00', 'service=7&date=2026-12-10&time=09%3A00', 'service=7&date=2026-12-12&time=09%3A15']) {
    assert.equal(parseSelection(new URLSearchParams(query), now), null, query);
  }
  assert.equal(endTime('09:00', 75), '10:15');
  assert.equal(endTime('22:30', 75), '23:45');
});

test('catalog rows become bookable services with real IDs; malformed rows are rejected', async () => {
  assert.deepEqual(parseService(serviceRow), {
    id: '7', title: 'Massage thư giãn', categoryId: '2', categoryLabel: 'Massage', duration: 60,
    price: '450.000 đ', priceValue: 450000, imageUrl: null, description: 'x', summary: 'x',
  });
  assert.equal(parseService({ ...serviceRow, hinh_anh: 'https://cdn.example/a.jpg' }).imageUrl, 'https://cdn.example/a.jpg');
  assert.equal(parseService({ ...serviceRow, hinh_anh: 'javascript:alert(1)' }).imageUrl, null);
  for (const bad of [null, { ...serviceRow, dichvu_id: 0 }, { ...serviceRow, don_gia: 450000 }, { ...serviceRow, thoi_luong: '60' }]) assert.throws(() => parseService(bad), { code: 'INVALID_RESPONSE' });
  const { request, calls } = fakeApi(url => url.includes('/services/7') ? ok(serviceRow) : ok([serviceRow], { pagination: { page: 1, limit: 100, total: 1, total_pages: 1 } }));
  assert.equal((await listBookableServices(request))[0].id, '7');
  assert.equal((await getBookableService('7', request)).title, 'Massage thư giãn');
  assert.deepEqual(calls.map(c => c.url), ['/api/services?limit=100&sort_by=name&sort_order=asc', '/api/services/7']);
  await assert.rejects(getBookableService('massage', request), { code: 'VALIDATION_ERROR' });
});

test('catalog includes services beyond the first page for direct booking links', async () => {
  const { request, calls } = fakeApi(url => {
    const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '1');
    return ok([{ ...serviceRow, dichvu_id: page === 1 ? 7 : 150 }], { pagination: { page, total_pages: 2 } });
  });
  const services = await listBookableServices(request);
  assert.equal(calls.length, 2);
  assert.equal(initialSelection(new URLSearchParams('service=150'), services.map(service => service.id)).serviceId, '150');
});

test('available slots are read without CSRF and validated', async () => {
  const { request, calls } = fakeApi(() => ok({ serviceId: 7, date: '2026-12-12', timeZone: 'Asia/Ho_Chi_Minh', durationMinutes: 60, price: '450000.00',
    slots: [{ time: '09:30', startAt: '2026-12-12T09:30:00+07:00', endAt: '2026-12-12T10:30:00+07:00' }, { time: '09:00', startAt: '', endAt: '' }] }));
  assert.deepEqual(await getAvailableSlots('7', '2026-12-12', request), { serviceId: '7', date: '2026-12-12', durationMinutes: 60, price: '450.000 đ', times: ['09:00', '09:30'] });
  assert.equal(calls[0].url, '/api/services/7/available-slots?date=2026-12-12'); assert.equal(calls[0].init.headers['X-CSRF-Token'], undefined);
  const bad = fakeApi(() => ok({ durationMinutes: 60, price: '1.00', slots: [{ time: '09:15' }] }));
  await assert.rejects(getAvailableSlots('7', '2026-12-12', bad.request), { code: 'INVALID_RESPONSE' });
});

test('booking POSTs the selection with CSRF and an Idempotency-Key; a replayed 200 is accepted', async () => {
  for (const status of [201, 200]) {
    const { request, calls } = fakeApi(() => ok(appointmentRow, {}, status));
    const appointment = await createAppointment(selection, '0f8fad5b-d9cb-469f-a165-70867728950e', request);
    assert.deepEqual(calls.map(c => c.url), ['/api/auth/csrf', '/api/appointments']);
    const post = calls[1];
    assert.equal(post.init.method, 'POST'); assert.equal(post.init.headers['X-CSRF-Token'], 'csrf');
    assert.equal(post.init.headers['Idempotency-Key'], '0f8fad5b-d9cb-469f-a165-70867728950e');
    assert.equal(post.init.headers['X-Auth-Mode'], 'cookie'); assert.equal(post.init.credentials, 'include');
    assert.deepEqual(post.body, { serviceId: 7, date: '2026-12-12', time: '09:00' });
    assert.equal(appointment.id, 41);
  }
});

test('extra headers cannot override the client auth/CSRF headers', async () => {
  const { request, calls } = fakeApi(() => ok({}));
  await request('/x', { method: 'POST', body: {}, headers: { 'X-CSRF-Token': 'forged', 'X-Auth-Mode': 'bearer', 'Idempotency-Key': 'k' } });
  assert.equal(calls[1].init.headers['X-CSRF-Token'], 'csrf'); assert.equal(calls[1].init.headers['X-Auth-Mode'], 'cookie'); assert.equal(calls[1].init.headers['Idempotency-Key'], 'k');
});

test('appointments are parsed in Vietnam time through an allowlist', async () => {
  const appointment = parseAppointment({ ...appointmentRow, customerEmail: 'private@example.com' });
  assert.deepEqual(appointment, {
    id: 41, code: 'LH-abc', serviceId: '7', serviceName: 'Massage thư giãn', staffName: 'Nhân viên A', durationMinutes: 60, price: '450.000 đ',
    startAt: '2026-12-12T09:00:00+07:00', endAt: '2026-12-12T10:00:00+07:00', date: '2026-12-12', time: '09:00', endTime: '10:00',
    status: 'BOOKED', paymentStatus: 'UNPAID', cancellationAllowed: true,
  });
  for (const bad of [{ ...appointmentRow, startAt: '2026-12-12T02:00:00Z' }, { ...appointmentRow, id: '41' }, { ...appointmentRow, price: 450000 }]) assert.throws(() => parseAppointment(bad), { code: 'INVALID_RESPONSE' });
  const { request, calls } = fakeApi(() => ok(appointmentRow));
  assert.equal((await getAppointment('41', request)).code, 'LH-abc'); assert.equal(calls[0].url, '/api/appointments/41');
  await assert.rejects(getAppointment('../users', request), { status: 404 });
});

test('the same selection reuses its idempotency key; a new selection or a cleared key gets a new one', () => {
  const storage = memoryStorage();
  let n = 0; const next = () => `00000000-0000-4000-8000-00000000000${++n}`;
  const first = bookingKey(storage, selection, next);
  assert.equal(bookingKey(storage, selection, next), first);
  assert.notEqual(bookingKey(storage, { ...selection, time: '09:30' }, next), first);
  clearBookingKey(storage);
  assert.equal(storage.data.has(bookingKeyStorage), false);
  assert.equal(bookingKey({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }, selection, next), '00000000-0000-4000-8000-000000000003');
  storage.setItem(bookingKeyStorage, '{broken');
  assert.match(bookingKey(storage, selection, next), /^00000000-/);
});

test('booking errors become Vietnamese messages without server diagnostics', () => {
  assert.match(bookingErrorMessage(new ApiError(409, 'CUSTOMER_SCHEDULE_CONFLICT')), /trùng khung giờ/);
  assert.match(bookingErrorMessage(new ApiError(409, 'BOOKING_BUSY')), /vài giây/);
  assert.match(bookingErrorMessage(new ApiError(0, 'TIMEOUT')), /không bị tạo hai lần/);
  assert.match(bookingErrorMessage(new ApiError(403, 'FORBIDDEN')), /khách hàng/);
  assert.match(bookingErrorMessage(new ApiError(403, 'CSRF_INVALID')), /tải lại trang/);
  assert.match(bookingErrorMessage(new ApiError(500, 'INTERNAL_ERROR')), /Đã có lỗi/);
  assert.match(bookingErrorMessage(new Error('SQL secret')), /Đã có lỗi/);
});
