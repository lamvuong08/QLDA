import assert from 'node:assert/strict';
import test from 'node:test';
import { createApiClient, ApiError } from '../src/services/apiClient.ts';
import {
  attachShiftHours,
  calendarAppointments,
  evaluateAppointmentActions,
  filterAppointments,
  placeAppointments,
  shiftHoursLabel,
} from '../src/features/staff-appointments/model.ts';
import {
  createStaffAppointmentsApi,
  staffAppointmentErrorMessage,
  staffConflictMessages,
} from '../src/features/staff-appointments/staffAppointments.api.ts';

const shift = (date, starts, ends, appointments = [], active = true) => ({
  id: 1,
  staffId: 2,
  staffName: 'Trần Thu Hà',
  date,
  starts,
  ends,
  active,
  appointments,
});

const rawVisit = (id, overrides = {}) => ({
  id,
  code: `LH-000${id}`,
  status: 'BOOKED',
  staffId: 2,
  staffName: 'Trần Thu Hà',
  customerName: 'Nguyễn Văn An',
  startAt: '2026-12-30T09:00:00+07:00',
  endAt: '2026-12-30T10:00:00+07:00',
  lineId: 41,
  packageId: null,
  serviceId: 5,
  itemName: 'Massage thư giãn',
  orderId: 12,
  orderCode: 'DH-B-000012',
  orderStatus: 'PENDING',
  paymentStatus: 'UNPAID',
  ...overrides,
});

const rawDetail = (id, overrides = {}) => ({
  ...rawVisit(id, overrides),
  note: 'Khách thích tinh dầu sả chanh',
  cancellationReason: null,
  completedBy: null,
  totalSessions: 1,
  ...overrides,
});

const parsedVisit = (id, overrides = {}) => {
  const row = rawVisit(id, overrides);
  return {
    ...row,
    date: row.startAt.slice(0, 10),
    starts: row.startAt.slice(11, 16),
    ends: row.endAt.slice(11, 16),
    serviceName: row.itemName,
  };
};

const success = (data, status = 200) => Response.json({ success: true, message: 'OK', data }, { status });
const mockApi = fetcher => createStaffAppointmentsApi(createApiClient({ baseUrl: 'https://spa.test/api', fetcher }));
const vnTime = (date, time) => Date.parse(`${date}T${time}+07:00`);

test('attaches matching shift hours and shows — instead of hiding appointments outside shifts', () => {
  const visits = [
    parsedVisit(2, { startAt: '2026-12-30T18:00:00+07:00', endAt: '2026-12-30T19:00:00+07:00' }),
    parsedVisit(1, { startAt: '2026-12-30T09:00:00+07:00', endAt: '2026-12-30T10:00:00+07:00' }),
  ];
  const enriched = attachShiftHours(visits, [shift('2026-12-30', '08:00', '17:00')]);
  assert.deepEqual(enriched.map(row => row.id), [1, 2]);
  assert.equal(shiftHoursLabel(enriched[0]), '08:00 – 17:00');
  assert.equal(shiftHoursLabel(enriched[1]), '—');
});

test('places simultaneous appointments in separate lanes and hides CANCELLED and NO_SHOW on calendar only', () => {
  const items = attachShiftHours([
    parsedVisit(1, { startAt: '2026-12-29T09:00:00+07:00', endAt: '2026-12-29T10:00:00+07:00', status: 'BOOKED' }),
    parsedVisit(2, { startAt: '2026-12-29T09:00:00+07:00', endAt: '2026-12-29T09:30:00+07:00', status: 'CHECKED_IN' }),
    parsedVisit(3, { startAt: '2026-12-29T09:30:00+07:00', endAt: '2026-12-29T10:30:00+07:00', status: 'IN_SERVICE' }),
    parsedVisit(4, { startAt: '2026-12-29T12:00:00+07:00', endAt: '2026-12-29T13:00:00+07:00', status: 'COMPLETED' }),
    parsedVisit(5, { startAt: '2026-12-29T09:00:00+07:00', endAt: '2026-12-29T10:00:00+07:00', status: 'CANCELLED' }),
    parsedVisit(6, { startAt: '2026-12-29T09:00:00+07:00', endAt: '2026-12-29T10:00:00+07:00', status: 'NO_SHOW' }),
  ]);
  const calendarVisible = calendarAppointments(items);
  assert.deepEqual(calendarVisible.map(row => row.id), [2, 1, 3, 4]);

  const placed = Object.fromEntries(placeAppointments(calendarVisible).map(row => [row.id, row]));
  assert.equal(placed[1].lanes, 2);
  assert.notEqual(placed[1].lane, placed[2].lane);
  assert.equal(placed[3].lane, placed[2].lane);
  assert.equal(placed[4].lanes, 1);
});

test('searches customers without accents and filters across all 6 appointment statuses in list view', () => {
  const statuses = ['BOOKED', 'CHECKED_IN', 'IN_SERVICE', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
  const names = ['Nguyễn Văn An', 'Lê Đức', 'Trần Bình', 'Phạm Mai', 'Đỗ Hùng', 'Nguyen Van Binh'];
  const flat = attachShiftHours(statuses.map((status, index) => parsedVisit(index + 1, {
    customerName: names[index],
    status,
  })));

  const ids = filters => filterAppointments(flat, { search: '', status: 'ALL', ...filters }).map(row => row.id);
  assert.deepEqual(ids({ search: 'nguyen van' }), [1, 6]);
  assert.deepEqual(ids({ search: 'duc' }), [2]);
  for (let i = 0; i < statuses.length; i++) {
    assert.deepEqual(ids({ status: statuses[i] }), [i + 1]);
  }
});

test('staffAppointmentsApi.list paginates when page reaches 100 items, enforces 31-day limit, and rejects malformed rows', async () => {
  const pages = [];
  const api = mockApi(async raw => {
    const url = new URL(raw);
    assert.equal(url.pathname, '/api/staff/appointments');
    assert.equal(url.searchParams.get('limit'), '100');
    assert.equal(url.searchParams.get('status'), 'BOOKED');
    assert.equal(url.searchParams.get('orderId'), '12');
    const page = Number(url.searchParams.get('page'));
    pages.push(page);
    const rows = page === 1
      ? Array.from({ length: 100 }, (_, i) => rawVisit(i + 1))
      : [rawVisit(101), rawVisit(102)];
    return success(rows);
  });

  const result = await api.list('2026-12-01', '2026-12-31', { status: 'BOOKED', orderId: 12 });
  assert.deepEqual(pages, [1, 2]);
  assert.equal(result.length, 102);
  assert.equal(result[101].id, 102);

  await assert.rejects(api.list('2026-12-01', '2027-01-01'), { status: 400, code: 'VALIDATION_ERROR' });
  await assert.rejects(api.list('2026-12-10', '2026-12-09'), { status: 400, code: 'VALIDATION_ERROR' });
  await assert.rejects(
    mockApi(async () => success([{ ...rawVisit(1), status: 'UNKNOWN' }])).list('2026-12-01', '2026-12-07'),
    { code: 'INVALID_RESPONSE' },
  );
  await assert.rejects(
    mockApi(async () => success({ items: [] })).list('2026-12-01', '2026-12-07'),
    { code: 'INVALID_RESPONSE' },
  );
});

test('detail, changeStatus, startSession, and completeSession send exact paths, headers, and bodies', async () => {
  const calls = [];
  let failStartOnce = true;
  const key = '550e8400-e29b-41d4-a716-446655440000';

  const api = mockApi(async (raw, options = {}) => {
    const url = new URL(raw);
    if (url.pathname === '/api/auth/csrf') return success({ csrf_token: 'csrf-23' });
    const body = options.body ? JSON.parse(options.body) : undefined;
    calls.push({ method: options.method ?? 'GET', path: url.pathname, headers: options.headers, body });

    if (url.pathname === '/api/staff/appointments/7') {
      return success(rawDetail(7, { totalSessions: 5, packageId: 9, orderStatus: 'CONFIRMED', paymentStatus: 'PAID' }));
    }
    if (url.pathname === '/api/staff/appointments/7/status') {
      return success(rawDetail(7, {
        status: body.status,
        cancellationReason: body.status === 'CANCELLED' ? body.reason : null,
      }));
    }
    if (url.pathname === '/api/staff/orders/12/sessions') {
      if (failStartOnce) {
        failStartOnce = false;
        throw new Error('offline');
      }
      return success(rawDetail(88, {
        code: `LH-G-${key}`,
        status: 'IN_SERVICE',
        orderId: 12,
        lineId: 41,
        packageId: 9,
        orderStatus: 'CONFIRMED',
        paymentStatus: 'PAID',
        totalSessions: 5,
      }), 201);
    }
    if (url.pathname === '/api/staff/orders/12/sessions/88/complete') {
      return success(rawDetail(88, {
        status: 'COMPLETED',
        orderId: 12,
        lineId: 41,
        packageId: 9,
        completedBy: 2,
        orderStatus: 'CONFIRMED',
        paymentStatus: 'PAID',
        totalSessions: 5,
      }));
    }
    throw new Error(`Unexpected ${url.pathname}`);
  });

  const detail = await api.detail(7);
  assert.equal(detail.note, 'Khách thích tinh dầu sả chanh');
  assert.equal(detail.totalSessions, 5);

  // Non-CANCELLED transition must NOT include reason even if passed.
  await api.changeStatus(7, 'CHECKED_IN', 'ignored reason');
  assert.deepEqual(calls.at(-1).body, { status: 'CHECKED_IN' });

  // CANCELLED requires 1-500 trimmed reason characters.
  await assert.rejects(api.changeStatus(7, 'CANCELLED', '   '), { status: 400, code: 'VALIDATION_ERROR' });
  await assert.rejects(api.changeStatus(7, 'CANCELLED', 'a'.repeat(501)), { status: 400, code: 'VALIDATION_ERROR' });
  const cancelled = await api.changeStatus(7, 'CANCELLED', '  Khách báo bận đột xuất  ');
  assert.deepEqual(calls.at(-1).body, { status: 'CANCELLED', reason: 'Khách báo bận đột xuất' });
  assert.equal(cancelled.cancellationReason, 'Khách báo bận đột xuất');

  // startSession omits staffId, validates UUID, and retry preserves exact Idempotency-Key.
  await assert.rejects(api.startSession(12, 41, 'not-a-uuid'), { status: 400, code: 'VALIDATION_ERROR' });
  await assert.rejects(api.startSession(12, 41, key), { code: 'NETWORK_ERROR' });
  const started = await api.startSession(12, 41, key);
  assert.equal(started.id, 88);
  const startCalls = calls.filter(c => c.path === '/api/staff/orders/12/sessions');
  assert.equal(startCalls.length, 2);
  for (const call of startCalls) {
    assert.equal(call.method, 'POST');
    assert.equal(call.headers['Idempotency-Key'], key);
    assert.equal(call.headers['X-CSRF-Token'], 'csrf-23');
    assert.deepEqual(call.body, { lineId: 41 });
    assert.equal('staffId' in call.body, false);
  }

  const completed = await api.completeSession(12, 88);
  assert.equal(completed.status, 'COMPLETED');
  assert.deepEqual(calls.at(-1), {
    method: 'POST',
    path: '/api/staff/orders/12/sessions/88/complete',
    headers: calls.at(-1).headers,
    body: {},
  });
});

test('all 14 HTTP 409 conflict codes map to Vietnamese user-facing messages', () => {
  const requiredCodes = [
    'INVALID_TRANSITION',
    'CHECK_IN_TIME',
    'TOO_EARLY',
    'SERVICE_TIME',
    'PAID_ORDER',
    'PAYMENT_REQUIRED',
    'PACKAGE_INACTIVE',
    'PACKAGE_EXHAUSTED',
    'SERVICE_BUSY',
    'SHARED_ORDER',
    'BOOKING_BUSY',
    'ACCOUNT_UNAVAILABLE',
    'SLOT_UNAVAILABLE',
    'IDEMPOTENCY_KEY_CONFLICT',
  ];
  for (const code of requiredCodes) {
    assert.equal(Object.hasOwn(staffConflictMessages, code), true, `Missing mapping for ${code}`);
    const message = staffAppointmentErrorMessage(new ApiError(409, code));
    assert.ok(message.length > 10);
    assert.doesNotMatch(message, new RegExp(code));
  }
});

test('evaluateAppointmentActions enforces UTC+7 time boundaries, payment rules, and package vs single-service cancellation', () => {
  const baseSingleUnpaid = parsedVisit(1, {
    status: 'BOOKED',
    startAt: '2026-12-30T09:00:00+07:00',
    endAt: '2026-12-30T10:00:00+07:00',
    packageId: null,
    orderStatus: 'PENDING',
    paymentStatus: 'UNPAID',
  });
  const singlePaid = { ...baseSingleUnpaid, orderStatus: 'CONFIRMED', paymentStatus: 'PAID' };
  const pkgVisit = { ...singlePaid, packageId: 9 };

  // BOOKED: day before -> no check-in, no no-show, can cancel unpaid single & package, cannot cancel paid single
  const dayBefore = evaluateAppointmentActions(baseSingleUnpaid, vnTime('2026-12-29', '15:00:00'));
  assert.equal(dayBefore.canCheckIn, false);
  assert.equal(dayBefore.canMarkNoShow, false);
  assert.equal(dayBefore.canCancel, true);
  assert.equal(dayBefore.cancelsUnpaidSingleOrder, true);
  assert.equal(evaluateAppointmentActions(singlePaid, vnTime('2026-12-29', '15:00:00')).canCancel, false);
  assert.equal(evaluateAppointmentActions(pkgVisit, vnTime('2026-12-29', '15:00:00')).canCancel, true);
  assert.equal(evaluateAppointmentActions(pkgVisit, vnTime('2026-12-29', '15:00:00')).cancelsUnpaidSingleOrder, false);

  // BOOKED: appointment day before endAt -> can check in; exact endAt -> cannot check in, can mark no-show
  const morning = evaluateAppointmentActions(baseSingleUnpaid, vnTime('2026-12-30', '08:15:00'));
  assert.equal(morning.canCheckIn, true);
  assert.equal(morning.canMarkNoShow, false);

  const justBeforeEnd = evaluateAppointmentActions(baseSingleUnpaid, vnTime('2026-12-30', '09:59:59'));
  assert.equal(justBeforeEnd.canCheckIn, true);
  assert.equal(justBeforeEnd.canMarkNoShow, false);

  const atEnd = evaluateAppointmentActions(baseSingleUnpaid, vnTime('2026-12-30', '10:00:00'));
  assert.equal(atEnd.canCheckIn, false);
  assert.equal(atEnd.canMarkNoShow, true);

  // CHECKED_IN: unpaid vs paid, before start vs in window vs past endAt
  const checkedInUnpaid = { ...baseSingleUnpaid, status: 'CHECKED_IN' };
  const unpaidInSlot = evaluateAppointmentActions(checkedInUnpaid, vnTime('2026-12-30', '09:10:00'));
  assert.equal(unpaidInSlot.canStart, false);
  assert.equal(unpaidInSlot.needsPaymentToStart, true);
  assert.equal(unpaidInSlot.pastStartWindow, false);
  assert.equal(unpaidInSlot.canCancel, true);

  const checkedInPaidPkg = { ...pkgVisit, status: 'CHECKED_IN' };
  const paidBeforeStart = evaluateAppointmentActions(checkedInPaidPkg, vnTime('2026-12-30', '08:50:00'));
  assert.equal(paidBeforeStart.canStart, false);
  assert.equal(paidBeforeStart.waitingForStartWindow, true);
  assert.equal(paidBeforeStart.needsPaymentToStart, false);

  const paidInSlot = evaluateAppointmentActions(checkedInPaidPkg, vnTime('2026-12-30', '09:00:00'));
  assert.equal(paidInSlot.canStart, true);
  assert.equal(paidInSlot.canCancel, true);

  const paidPastEnd = evaluateAppointmentActions(checkedInPaidPkg, vnTime('2026-12-30', '10:00:00'));
  assert.equal(paidPastEnd.canStart, false);
  assert.equal(paidPastEnd.pastStartWindow, true);
  assert.equal(paidPastEnd.canCancel, true);

  const paidSinglePastEnd = evaluateAppointmentActions({ ...singlePaid, status: 'CHECKED_IN' }, vnTime('2026-12-30', '10:05:00'));
  assert.equal(paidSinglePastEnd.pastStartWindow, true);
  assert.equal(paidSinglePastEnd.canCancel, false);

  // IN_SERVICE: only Complete
  const inService = evaluateAppointmentActions({ ...pkgVisit, status: 'IN_SERVICE' }, vnTime('2026-12-30', '09:20:00'));
  assert.equal(inService.canComplete, true);
  assert.equal(inService.canCancel, false);
  assert.equal(inService.canStart, false);

  // Terminal statuses: no buttons
  for (const terminal of ['COMPLETED', 'CANCELLED', 'NO_SHOW']) {
    const actions = evaluateAppointmentActions({ ...pkgVisit, status: terminal }, vnTime('2026-12-30', '09:20:00'));
    assert.equal(actions.canCheckIn, false);
    assert.equal(actions.canMarkNoShow, false);
    assert.equal(actions.canStart, false);
    assert.equal(actions.canComplete, false);
    assert.equal(actions.canCancel, false);
  }
});
