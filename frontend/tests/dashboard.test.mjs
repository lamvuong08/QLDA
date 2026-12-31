import assert from 'node:assert/strict';
import test from 'node:test';
import { loginDestination, roleHome } from '../src/features/auth/authorization.ts';
import {
  formatOpenShiftsSummary,
  formatTodayAppointmentsSubline,
  monthToDateRange,
  openShiftWindows,
  selectStaffSpotlightAppointment,
  summarizeTodayAppointments,
  upcomingTodayAppointments,
} from '../src/features/dashboard/model.ts';

function makeVisit(id, starts, ends, status, overrides = {}) {
  const date = overrides.date ?? '2026-12-31';
  return {
    id,
    code: `LH-${id}`,
    status,
    staffId: 2,
    staffName: 'Trần Thị B',
    customerName: `Khách ${id}`,
    date,
    starts,
    ends,
    startAt: `${date}T${starts}:00+07:00`,
    endAt: `${date}T${ends}:00+07:00`,
    lineId: 10 + id,
    packageId: null,
    serviceId: 1,
    itemName: 'Massage thư giãn',
    serviceName: 'Massage thư giãn',
    orderId: 100 + id,
    orderCode: `DH-${100 + id}`,
    orderStatus: 'CONFIRMED',
    paymentStatus: 'PAID',
    ...overrides,
  };
}

test('upcomingTodayAppointments keeps only BOOKED/CHECKED_IN before endAt, sorted by time, and enforces limit', () => {
  const nowMs = Date.parse('2026-12-31T10:30:00+07:00');
  const items = [
    makeVisit(1, '14:00', '15:00', 'BOOKED'),
    makeVisit(2, '08:00', '09:00', 'BOOKED'), // past endAt
    makeVisit(3, '09:30', '10:30', 'CHECKED_IN'), // endAt === nowIso -> already ended
    makeVisit(4, '10:00', '11:00', 'CHECKED_IN'), // started, not yet past endAt -> included
    makeVisit(5, '11:00', '12:00', 'CANCELLED'),
    makeVisit(6, '11:30', '12:30', 'NO_SHOW'),
    makeVisit(7, '10:15', '11:15', 'IN_SERVICE'),
    makeVisit(8, '08:30', '09:30', 'COMPLETED'),
    makeVisit(9, '10:00', '10:45', 'BOOKED'),
  ];

  const upcoming = upcomingTodayAppointments(items, nowMs);
  assert.deepEqual(
    upcoming.map(item => item.id),
    [9, 4, 1],
  );

  const limited = upcomingTodayAppointments(items, nowMs, 2);
  assert.deepEqual(
    limited.map(item => item.id),
    [9, 4],
  );
});

test('selectStaffSpotlightAppointment prioritizes IN_SERVICE over upcoming BOOKED/CHECKED_IN and falls back cleanly', () => {
  const nowMs = Date.parse('2026-12-31T10:15:00+07:00');
  const bookedEarly = makeVisit(1, '10:00', '11:00', 'CHECKED_IN');
  const inServiceLater = makeVisit(2, '10:30', '11:30', 'IN_SERVICE');
  const inServiceEarlier = makeVisit(3, '10:00', '11:00', 'IN_SERVICE');
  const cancelled = makeVisit(4, '11:00', '12:00', 'CANCELLED');

  const activeSpotlight = selectStaffSpotlightAppointment(
    [bookedEarly, inServiceLater, inServiceEarlier, cancelled],
    nowMs,
  );
  assert.deepEqual(activeSpotlight, {
    kind: 'in_service',
    appointment: inServiceEarlier,
  });

  const nextSpotlight = selectStaffSpotlightAppointment([cancelled, bookedEarly], nowMs);
  assert.deepEqual(nextSpotlight, {
    kind: 'next',
    appointment: bookedEarly,
  });

  const pastAndClosedOnly = [
    makeVisit(10, '08:00', '09:00', 'BOOKED'),
    makeVisit(11, '09:00', '10:00', 'COMPLETED'),
    makeVisit(12, '11:00', '12:00', 'CANCELLED'),
    makeVisit(13, '12:00', '13:00', 'NO_SHOW'),
  ];
  assert.equal(selectStaffSpotlightAppointment(pastAndClosedOnly, nowMs), null);
});

test('summarizeTodayAppointments counts all statuses including cancelled and no-show and calculates active service count', () => {
  const items = [
    makeVisit(1, '08:00', '09:00', 'COMPLETED'),
    makeVisit(2, '09:00', '10:00', 'COMPLETED'),
    makeVisit(3, '10:00', '11:00', 'IN_SERVICE'),
    makeVisit(4, '10:30', '11:30', 'CHECKED_IN'),
    makeVisit(5, '13:00', '14:00', 'BOOKED'),
    makeVisit(6, '14:00', '15:00', 'CANCELLED'),
    makeVisit(7, '15:00', '16:00', 'NO_SHOW'),
  ];

  const counts = summarizeTodayAppointments(items);
  assert.deepEqual(counts, {
    total: 7,
    booked: 1,
    checkedIn: 1,
    inService: 1,
    completed: 2,
    cancelled: 1,
    noShow: 1,
    activeServiceCount: 2,
  });
  assert.equal(formatTodayAppointmentsSubline(counts), '2 hoàn thành · 1 hủy · 1 không đến');
});

test('dashboard helpers handle empty appointment and shift lists and month-to-date ranges', () => {
  const nowMs = Date.parse('2026-12-31T09:00:00+07:00');
  assert.deepEqual(summarizeTodayAppointments([]), {
    total: 0,
    booked: 0,
    checkedIn: 0,
    inService: 0,
    completed: 0,
    cancelled: 0,
    noShow: 0,
    activeServiceCount: 0,
  });
  assert.deepEqual(upcomingTodayAppointments([], nowMs, 6), []);
  assert.equal(selectStaffSpotlightAppointment([], nowMs), null);
  assert.deepEqual(monthToDateRange('2026-12-31'), { from: '2026-12-01', to: '2026-12-31' });

  assert.deepEqual(openShiftWindows([]), []);
  assert.equal(formatOpenShiftsSummary([]), 'Không có ca');
  assert.equal(
    formatOpenShiftsSummary([{ starts: '08:00', ends: '12:00', active: false }]),
    'Không có ca',
  );
  assert.equal(
    formatOpenShiftsSummary([
      { starts: '13:00', ends: '17:00', active: true },
      { starts: '08:00', ends: '12:00', active: true },
      { starts: '18:00', ends: '21:00', active: false },
    ]),
    '08:00 – 12:00, 13:00 – 17:00',
  );
});

test('default login destinations for ADMIN and STAFF lead to /quan-tri and /nhan-vien while preserving /quan-tri/tai-khoan', () => {
  assert.equal(roleHome('ADMIN'), '/quan-tri');
  assert.equal(roleHome('STAFF'), '/nhan-vien');
  assert.equal(loginDestination(null, 'ADMIN'), '/quan-tri');
  assert.equal(loginDestination(null, 'STAFF'), '/nhan-vien');
  assert.equal(loginDestination('/nhan-vien', 'ADMIN'), '/quan-tri');
  assert.equal(loginDestination('/quan-tri', 'STAFF'), '/nhan-vien');
  assert.equal(loginDestination('/quan-tri/tai-khoan', 'ADMIN'), '/quan-tri/tai-khoan');
  assert.equal(loginDestination('/quan-tri/tai-khoan', 'STAFF'), '/nhan-vien');
});
