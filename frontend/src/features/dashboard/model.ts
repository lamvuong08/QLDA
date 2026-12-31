import type { AppointmentStatus, ListedShift } from '../admin-shifts/appointments.ts';
import { sortByTime, spaTimestamp } from '../staff-appointments/model.ts';
import type { StaffAppointmentRecord } from '../staff-appointments/staffAppointments.api.ts';

export type DashboardAppointmentCounts = {
  total: number;
  booked: number;
  checkedIn: number;
  inService: number;
  completed: number;
  cancelled: number;
  noShow: number;
  activeServiceCount: number;
};

export type DashboardAppointmentItem = Pick<
  StaffAppointmentRecord,
  'id' | 'date' | 'starts' | 'ends' | 'endAt' | 'status'
>;

export type StaffSpotlightSelection<T extends DashboardAppointmentItem> =
  | { kind: 'in_service'; appointment: T }
  | { kind: 'next'; appointment: T };

/** Returns `[YYYY-MM-01, today]` for month-to-date report queries. */
export function monthToDateRange(today: string): { from: string; to: string } {
  return {
    from: `${today.slice(0, 7)}-01`,
    to: today,
  };
}

/** Counts every appointment status for today, keeping cancelled and no-show explicit. */
export function summarizeTodayAppointments(
  items: readonly Pick<StaffAppointmentRecord, 'status'>[],
): DashboardAppointmentCounts {
  const counts: DashboardAppointmentCounts = {
    total: items.length,
    booked: 0,
    checkedIn: 0,
    inService: 0,
    completed: 0,
    cancelled: 0,
    noShow: 0,
    activeServiceCount: 0,
  };

  for (const item of items) {
    const status: AppointmentStatus = item.status;
    if (status === 'BOOKED') counts.booked += 1;
    else if (status === 'CHECKED_IN') counts.checkedIn += 1;
    else if (status === 'IN_SERVICE') counts.inService += 1;
    else if (status === 'COMPLETED') counts.completed += 1;
    else if (status === 'CANCELLED') counts.cancelled += 1;
    else if (status === 'NO_SHOW') counts.noShow += 1;
  }

  counts.activeServiceCount = counts.checkedIn + counts.inService;
  return counts;
}

/** Formats the subline under "Lịch hẹn hôm nay": completed, cancelled, and no-show counts. */
export function formatTodayAppointmentsSubline(counts: DashboardAppointmentCounts): string {
  return `${counts.completed} hoàn thành · ${counts.cancelled} hủy · ${counts.noShow} không đến`;
}

/**
 * Upcoming appointments for today:
 * - status is BOOKED or CHECKED_IN
 * - current Vietnam timestamp has not passed `endAt` (`nowIso < item.endAt`)
 * - sorted ascending by time (`date`, `starts`, `ends`, `id`)
 */
export function upcomingTodayAppointments<T extends DashboardAppointmentItem>(
  items: readonly T[],
  nowMs = Date.now(),
  limit?: number,
): T[] {
  const nowIso = spaTimestamp(nowMs);
  const filtered = sortByTime(items).filter(
    item => (item.status === 'BOOKED' || item.status === 'CHECKED_IN') && nowIso < item.endAt,
  );
  return limit === undefined ? filtered : filtered.slice(0, Math.max(0, limit));
}

/**
 * Staff spotlight selection:
 * 1. If any appointment is currently `IN_SERVICE`, prioritize the earliest one.
 * 2. Otherwise pick the earliest upcoming (`BOOKED` / `CHECKED_IN`, not past `endAt`).
 * 3. Otherwise return `null`.
 */
export function selectStaffSpotlightAppointment<T extends DashboardAppointmentItem>(
  items: readonly T[],
  nowMs = Date.now(),
): StaffSpotlightSelection<T> | null {
  const ordered = sortByTime(items);
  const active = ordered.find(item => item.status === 'IN_SERVICE');
  if (active) {
    return { kind: 'in_service', appointment: active };
  }
  const [next] = upcomingTodayAppointments(ordered, nowMs, 1);
  return next ? { kind: 'next', appointment: next } : null;
}

/** Sorted time windows of open (`active !== false`) shifts for today. */
export function openShiftWindows(
  shifts: readonly Pick<ListedShift, 'starts' | 'ends' | 'active'>[],
): string[] {
  return shifts
    .filter(shift => shift.active !== false)
    .slice()
    .sort((a, b) => a.starts.localeCompare(b.starts) || a.ends.localeCompare(b.ends))
    .map(shift => `${shift.starts} – ${shift.ends}`);
}

/** Headline text for the Staff "Ca làm hôm nay" card ("08:00 – 17:00" or "Không có ca"). */
export function formatOpenShiftsSummary(
  shifts: readonly Pick<ListedShift, 'starts' | 'ends' | 'active'>[],
): string {
  const windows = openShiftWindows(shifts);
  return windows.length > 0 ? windows.join(', ') : 'Không có ca';
}
