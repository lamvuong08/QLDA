import test from 'node:test';
import assert from 'node:assert/strict';
import { loginDestination } from '../src/features/auth/authorization.ts';
import { staffAppointmentsPath } from '../src/features/staff-appointments/routes.ts';
import {
  confirmedPackageItems,
  createSessionIdempotencyTracker,
  evaluatePackageSessionActions,
  extractStaffSessionEntries,
  hasConfirmedPackage,
  linkedAppointmentRange,
  orderListSessionSummaries,
  packageTreatmentState,
  summarizePackageSessions,
} from '../src/features/staff-sessions/model.ts';
import {
  matchStaffSessions,
  staffSessionOrderPath,
  staffSessionsPath,
} from '../src/features/staff-sessions/routes.ts';

const customer = { id: 7, name: 'Nguyễn An', email: 'an@example.test', phone: '0901234567' };
const now = Date.parse('2026-12-28T03:00:00Z');

const pkgItem = {
  id: 41,
  packageId: 9,
  serviceId: 5,
  name: 'Gói An nhiên 5 buổi',
  unitPrice: '1990000.00',
  totalSessions: 5,
  minutes: 60,
  activatedAt: '2026-12-10T09:00:00+07:00',
  expiresAt: '2027-03-10T09:00:00+07:00',
  serviceName: 'Massage thư giãn',
  progress: { usedSessions: 2, bookedSessions: 0, remainingSessions: 3 },
};

const bookedPkgItem = {
  ...pkgItem,
  id: 42,
  packageId: 10,
  name: 'Gói Chăm sóc da 4 buổi',
  totalSessions: 4,
  progress: { usedSessions: 1, bookedSessions: 3, remainingSessions: 0 },
};

const completedPkgItem = {
  ...pkgItem,
  id: 44,
  packageId: 11,
  name: 'Gói Thư giãn 6 buổi',
  totalSessions: 6,
  progress: { usedSessions: 6, bookedSessions: 0, remainingSessions: 0 },
};

const singleServiceItem = {
  ...pkgItem,
  id: 43,
  packageId: null,
  name: 'Massage cổ vai gáy',
  totalSessions: 1,
  activatedAt: null,
  expiresAt: null,
  progress: { usedSessions: 0, bookedSessions: 1, remainingSessions: 0 },
};

const makeOrder = (id, status, items) => ({
  id,
  code: `DH-000${id}`,
  status,
  total: '1990000.00',
  createdAt: '2026-12-10T08:55:00+07:00',
  customer,
  items,
});

test('staff session routes match list and order detail paths and reject extra segments', () => {
  assert.deepEqual(matchStaffSessions(staffSessionsPath), { kind: 'list' });
  assert.deepEqual(matchStaffSessions(staffSessionOrderPath(15)), { kind: 'detail', id: '15' });
  assert.equal(matchStaffSessions('/nhan-vien/buoi-lieu-trinh/15/extra'), null);
  assert.equal(matchStaffSessions('/nhan-vien/don-hang/15'), null);
});

test('only STAFF can return to staff session and staff appointment paths after login', () => {
  const listUrl = `${staffSessionsPath}?page=2`;
  const detailUrl = staffSessionOrderPath(15);
  const appointmentsUrl = `${staffAppointmentsPath}?view=week`;

  for (const target of [listUrl, detailUrl, appointmentsUrl]) {
    assert.equal(loginDestination(target, 'STAFF'), target);
    assert.equal(loginDestination(target, 'CUSTOMER'), '/ho-so');
    assert.equal(loginDestination(target, 'ADMIN'), '/quan-tri/tai-khoan');
  }
});

test('order list session summaries cover unused, partial, booked, completed packages and omit single services or unpaid orders', () => {
  const pendingPkg = makeOrder(1, 'PENDING', [pkgItem]);
  const cancelledPkg = makeOrder(2, 'CANCELLED', [pkgItem]);
  const confirmedServiceOnly = makeOrder(3, 'CONFIRMED', [singleServiceItem]);

  for (const inapplicable of [pendingPkg, cancelledPkg, confirmedServiceOnly]) {
    assert.equal(hasConfirmedPackage(inapplicable), false);
    assert.deepEqual(confirmedPackageItems(inapplicable), []);
    assert.deepEqual(orderListSessionSummaries(inapplicable), []);
  }

  const unusedPkg = { ...pkgItem, totalSessions: 6, progress: { usedSessions: 0, bookedSessions: 0, remainingSessions: 6 } };
  const [unusedSummary] = orderListSessionSummaries(makeOrder(4, 'CONFIRMED', [unusedPkg]));
  assert.equal(unusedSummary.shortLabel, '0/6 buổi');
  assert.equal(unusedSummary.subLabel, 'Còn 6 buổi');
  assert.equal(unusedSummary.completed, false);

  const [partialSummary] = orderListSessionSummaries(makeOrder(5, 'CONFIRMED', [pkgItem]));
  assert.equal(partialSummary.shortLabel, '2/5 buổi');
  assert.equal(partialSummary.subLabel, 'Còn 3 buổi');
  assert.equal(partialSummary.completed, false);

  const [bookedSummary] = orderListSessionSummaries(makeOrder(6, 'CONFIRMED', [bookedPkgItem]));
  assert.equal(bookedSummary.shortLabel, '1/4 buổi');
  assert.equal(bookedSummary.subLabel, 'Còn 0 buổi · Đã đặt 3');

  const [completedSummary] = orderListSessionSummaries(makeOrder(7, 'CONFIRMED', [completedPkgItem]));
  assert.equal(completedSummary.shortLabel, '6/6 buổi');
  assert.equal(completedSummary.subLabel, 'Hoàn thành');
  assert.equal(completedSummary.completed, true);
});

test('null progress returns missing summary instead of inventing session numbers', () => {
  const withoutProgress = { ...pkgItem, id: 55, progress: null };
  assert.deepEqual(summarizePackageSessions(withoutProgress), {
    kind: 'missing',
    itemId: 55,
    name: 'Gói An nhiên 5 buổi',
    total: 5,
  });

  const order = makeOrder(8, 'CONFIRMED', [withoutProgress]);
  assert.equal(hasConfirmedPackage(order), true);
  assert.deepEqual(orderListSessionSummaries(order), [
    { kind: 'missing', itemId: 55, name: 'Gói An nhiên 5 buổi', total: 5 },
  ]);
});

test('session list extraction flattens multi-package confirmed orders, reuses treatmentState, and handles service-only pages', () => {
  const serviceOrder = makeOrder(10, 'CONFIRMED', [singleServiceItem]);
  const multiPkgOrder = makeOrder(11, 'CONFIRMED', [pkgItem, singleServiceItem, bookedPkgItem]);
  const pendingOrder = makeOrder(12, 'PENDING', [pkgItem]);

  assert.deepEqual(extractStaffSessionEntries([serviceOrder], now), []);

  const entries = extractStaffSessionEntries([serviceOrder, multiPkgOrder, pendingOrder], now);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].order.id, 11);
  assert.equal(entries[0].item.id, 41);
  assert.equal(entries[0].state, 'active');
  assert.equal(entries[0].summary.kind, 'progress');

  assert.equal(entries[1].order.id, 11);
  assert.equal(entries[1].item.id, 42);
  assert.equal(entries[1].state, 'exhausted');
  assert.equal(packageTreatmentState({ ...pkgItem, expiresAt: '2026-12-20T00:00:00+07:00' }, 'CONFIRMED', now), 'expired');
});

test('linkedAppointmentRange spans 15 days before and 15 days after today (31 days inclusive)', () => {
  const range = linkedAppointmentRange('2026-12-30');
  assert.deepEqual(range, { from: '2026-12-15', to: '2027-01-14' });
  const days = (Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / 86_400_000 + 1;
  assert.equal(days, 31);
});

test('evaluatePackageSessionActions filters by lineId, blocks walk-in start when today has BOOKED/CHECKED_IN, and exposes IN_SERVICE visits', () => {
  const testNow = Date.parse('2026-12-30T10:00:00+07:00');
  const makeVisit = (id, lineId, date, status) => ({
    id,
    code: `LH-0${id}`,
    status,
    staffId: 2,
    staffName: 'Nhân viên A',
    customerName: 'Nguyễn An',
    startAt: `${date}T09:00:00+07:00`,
    endAt: `${date}T10:00:00+07:00`,
    date,
    starts: '09:00',
    ends: '10:00',
    lineId,
    packageId: 9,
    serviceId: 5,
    itemName: pkgItem.name,
    serviceName: pkgItem.name,
    orderId: 11,
    orderCode: 'DH-00011',
    orderStatus: 'CONFIRMED',
    paymentStatus: 'PAID',
  });

  // Active package, no scheduled visit today (other line's BOOKED today is ignored; tomorrow's BOOKED is allowed)
  const ready = evaluatePackageSessionActions({
    orderStatus: 'CONFIRMED',
    item: pkgItem,
    appointments: [
      makeVisit(1, 999, '2026-12-30', 'BOOKED'),
      makeVisit(2, 41, '2026-12-31', 'BOOKED'),
      makeVisit(3, 41, '2026-12-30', 'CANCELLED'),
      makeVisit(4, 41, '2026-12-28', 'COMPLETED'),
    ],
    nowMs: testNow,
  });
  assert.deepEqual(ready.linkedVisits.map(v => v.id), [4, 3, 2]);
  assert.equal(ready.hasTodayScheduled, false);
  assert.equal(ready.canStartDirectSession, true);

  // Blocked when today already has BOOKED or CHECKED_IN for this lineId
  for (const status of ['BOOKED', 'CHECKED_IN']) {
    const scheduledToday = evaluatePackageSessionActions({
      orderStatus: 'CONFIRMED',
      item: pkgItem,
      appointments: [makeVisit(5, 41, '2026-12-30', status)],
      nowMs: testNow,
    });
    assert.equal(scheduledToday.hasTodayScheduled, true);
    assert.equal(scheduledToday.canStartDirectSession, false);
  }

  // Exposes IN_SERVICE visit for completion and prevents starting a second concurrent walk-in
  const activeVisit = evaluatePackageSessionActions({
    orderStatus: 'CONFIRMED',
    item: pkgItem,
    appointments: [makeVisit(6, 41, '2026-12-30', 'IN_SERVICE')],
    nowMs: testNow,
  });
  assert.equal(activeVisit.inServiceVisits.length, 1);
  assert.equal(activeVisit.inServiceVisits[0].id, 6);
  assert.equal(activeVisit.canStartDirectSession, false);

  // Blocked when package is exhausted, expired, inactive, missing progress, or linked visits still loading
  assert.equal(evaluatePackageSessionActions({
    orderStatus: 'CONFIRMED', item: bookedPkgItem, appointments: [], nowMs: testNow,
  }).canStartDirectSession, false);
  assert.equal(evaluatePackageSessionActions({
    orderStatus: 'CONFIRMED', item: { ...pkgItem, expiresAt: '2026-12-29T00:00:00+07:00' }, appointments: [], nowMs: testNow,
  }).canStartDirectSession, false);
  assert.equal(evaluatePackageSessionActions({
    orderStatus: 'PENDING', item: pkgItem, appointments: [], nowMs: testNow,
  }).canStartDirectSession, false);
  assert.equal(evaluatePackageSessionActions({
    orderStatus: 'CONFIRMED', item: { ...pkgItem, progress: null }, appointments: [], nowMs: testNow,
  }).canStartDirectSession, false);
  assert.equal(evaluatePackageSessionActions({
    orderStatus: 'CONFIRMED', item: pkgItem, appointments: [], linkedReady: false, nowMs: testNow,
  }).canStartDirectSession, false);
});

test('createSessionIdempotencyTracker keeps the same UUID across retries and mints a fresh UUID for a new session', () => {
  let seq = 0;
  const tracker = createSessionIdempotencyTracker(() => `00000000-0000-4000-8000-00000000000${++seq}`);

  const firstKey = tracker.open(41);
  assert.equal(firstKey, '00000000-0000-4000-8000-000000000001');
  // Retry of the same lineId reuses the exact UUID
  assert.equal(tracker.current(41), firstKey);
  assert.equal(tracker.current(41), firstKey);

  // Opening for a different package line or a subsequent session generates a fresh UUID
  const otherLineKey = tracker.open(42);
  assert.equal(otherLineKey, '00000000-0000-4000-8000-000000000002');
  assert.notEqual(otherLineKey, firstKey);

  tracker.clear();
  const nextSessionKey = tracker.open(41);
  assert.equal(nextSessionKey, '00000000-0000-4000-8000-000000000003');
});
