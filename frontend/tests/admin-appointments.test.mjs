import assert from 'node:assert/strict';
import test from 'node:test';
import { adminAppointmentsPath } from '../src/features/admin-appointments/routes.ts';
import { adminOrderPath } from '../src/features/admin-orders/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';
import {
  attachShiftHours,
  collectStaffOptions,
  filterByStaff,
  shiftHoursLabel,
} from '../src/features/staff-appointments/model.ts';
import { staffAppointmentErrorMessage } from '../src/features/staff-appointments/staffAppointments.api.ts';
import { ApiError } from '../src/services/apiClient.ts';

const makeShift = (id, staffId, staffName, starts, ends, appointments = [], active = true) => ({
  id,
  staffId,
  staffName,
  date: '2026-12-31',
  starts,
  ends,
  active,
  appointments,
});

const makeVisit = (id, staffId, staffName, starts, ends) => ({
  id,
  code: `LH-00${id}`,
  status: 'BOOKED',
  staffId,
  staffName,
  customerName: `Khách ${id}`,
  startAt: `2026-12-31T${starts}:00+07:00`,
  endAt: `2026-12-31T${ends}:00+07:00`,
  date: '2026-12-31',
  starts,
  ends,
  lineId: 10 + id,
  packageId: null,
  serviceId: 3,
  itemName: 'Chăm sóc da chuyên sâu',
  serviceName: 'Chăm sóc da chuyên sâu',
  orderId: 50 + id,
  orderCode: `DH-B-0000${50 + id}`,
  orderStatus: 'PENDING',
  paymentStatus: 'UNPAID',
});

test('two staff members with overlapping shifts each receive their own assigned shift hours', () => {
  const shifts = [
    makeShift(1, 2, 'Trần Thu Hà', '08:00', '16:00'),
    makeShift(2, 5, 'Lê Minh Châu', '09:00', '18:00'),
  ];
  const visits = [
    makeVisit(101, 5, 'Lê Minh Châu', '09:30', '10:30'),
    makeVisit(102, 2, 'Trần Thu Hà', '09:30', '10:30'),
    makeVisit(103, 9, 'Phạm Mai', '09:30', '10:30'),
  ];

  const enriched = Object.fromEntries(attachShiftHours(visits, shifts).map(item => [item.id, item]));
  assert.equal(shiftHoursLabel(enriched[101]), '09:00 – 18:00');
  assert.equal(shiftHoursLabel(enriched[102]), '08:00 – 16:00');
  // Unmatched staff must never borrow another staff member's overlapping shift
  assert.equal(shiftHoursLabel(enriched[103]), '—');
});

test('collectStaffOptions deduplicates by staff ID, includes staff without active shifts, sorts by name, and filterByStaff filters accurately', () => {
  const shiftStaff = [
    { id: 5, name: 'Trần Thu Hà' },
    { id: 2, name: 'Đặng Ngọc Ánh' },
  ];
  const visits = [
    makeVisit(1, 5, 'Trần Thu Hà', '09:00', '10:00'),
    makeVisit(2, 8, 'Bùi Lan Phương', '10:00', '11:00'),
    makeVisit(3, 8, 'Bùi Lan Phương', '14:00', '15:00'),
  ];

  const options = collectStaffOptions(visits, shiftStaff);
  assert.deepEqual(options, [
    { id: 8, name: 'Bùi Lan Phương' },
    { id: 2, name: 'Đặng Ngọc Ánh' },
    { id: 5, name: 'Trần Thu Hà' },
  ]);

  assert.deepEqual(filterByStaff(visits, 0).map(v => v.id), [1, 2, 3]);
  assert.deepEqual(filterByStaff(visits, 8).map(v => v.id), [2, 3]);
  assert.deepEqual(filterByStaff(visits, 2).map(v => v.id), []);
});

test('loginDestination allows only ADMIN to return to /quan-tri/lich-hen and admin helpers avoid staff wording/paths', () => {
  const next = `${adminAppointmentsPath}?view=list`;
  assert.equal(loginDestination(next, 'ADMIN'), next);
  assert.equal(loginDestination(next, 'STAFF'), '/nhan-vien');
  assert.equal(loginDestination(next, 'CUSTOMER'), '/ho-so');

  assert.equal(adminOrderPath(42), '/quan-tri/don-hang/42');
  const adminNotFound = staffAppointmentErrorMessage(new ApiError(404, 'NOT_FOUND'), { isAdmin: true });
  assert.doesNotMatch(adminNotFound, /của bạn|phụ trách/);
});
