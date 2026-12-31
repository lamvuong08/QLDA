import { appointmentStatuses } from '../admin-shifts/appointments.ts';
import type { AppointmentStatus, ListedShift } from '../admin-shifts/appointments.ts';
import type { StaffOption } from '../admin-shifts/shifts.ts';
import type { StaffAppointmentRecord } from './staffAppointments.api.ts';

/** One appointment assigned to the signed-in staff member, enriched with shift hours when matched. */
export type StaffAppointment = StaffAppointmentRecord & {
  shiftStarts: string | null;
  shiftEnds: string | null;
};

export type PlacedAppointment = StaffAppointment & { lane: number; lanes: number };

export const statusOrder = Object.keys(appointmentStatuses) as AppointmentStatus[];
export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const durationMinutes = (item: Pick<StaffAppointment, 'starts' | 'ends'> & { startAt?: string; endAt?: string }) => {
  if (item.startAt && item.endAt) {
    const diff = Math.round((Date.parse(item.endAt) - Date.parse(item.startAt)) / 60_000);
    if (Number.isFinite(diff) && diff > 0) return diff;
  }
  return toMinutes(item.ends) - toMinutes(item.starts);
};

const vietnamOffsetMs = 7 * 60 * 60 * 1000;

/** Formats a timestamp in Vietnam local time (UTC+7) matching backend `toApi(toSql(ms))`. */
export function spaTimestamp(nowMs = Date.now()): string {
  return `${new Date(nowMs + vietnamOffsetMs).toISOString().slice(0, 19)}+07:00`;
}

export function sortByTime<T extends Pick<StaffAppointment, 'id' | 'date' | 'starts' | 'ends'>>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.date.localeCompare(b.date) || a.starts.localeCompare(b.starts) || a.ends.localeCompare(b.ends) || a.id - b.id);
}

/** Attaches matching active shift hours for the assigned staff member without ever dropping unmatched appointments. */
export function attachShiftHours(
  appointments: readonly StaffAppointmentRecord[],
  shifts: readonly ListedShift[] = [],
): StaffAppointment[] {
  const activeShifts = shifts.filter(shift => shift.active !== false);
  const enriched = appointments.map(item => {
    const byId = activeShifts.find(
      shift => shift.staffId === item.staffId && shift.date === item.date && shift.appointments?.some(entry => entry.id === item.id),
    );
    const covering = byId ?? activeShifts.find(
      shift => shift.staffId === item.staffId && shift.date === item.date && shift.starts <= item.starts && item.ends <= shift.ends,
    );
    return {
      ...item,
      shiftStarts: covering ? covering.starts : null,
      shiftEnds: covering ? covering.ends : null,
    };
  });
  return sortByTime(enriched);
}

/** Merges active staff from /admin/shifts with staff present in appointments, deduplicated by ID and sorted by name. */
export function collectStaffOptions(
  appointments: readonly Pick<StaffAppointmentRecord, 'staffId' | 'staffName'>[],
  shiftStaff: readonly StaffOption[] = [],
): StaffOption[] {
  const byId = new Map<number, string>();
  for (const member of shiftStaff) {
    const name = member.name.trim();
    if (name) byId.set(member.id, name);
  }
  for (const item of appointments) {
    const name = item.staffName.trim();
    if (!byId.has(item.staffId) && name) byId.set(item.staffId, name);
  }
  return [...byId.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.id - b.id);
}

/** Filters appointments by assigned staffId on the frontend (0 = all staff). */
export function filterByStaff<T extends Pick<StaffAppointmentRecord, 'staffId'>>(
  items: readonly T[],
  staffId: number,
): T[] {
  return staffId > 0 ? items.filter(item => item.staffId === staffId) : [...items];
}

export function shiftHoursLabel(item: Pick<StaffAppointment, 'shiftStarts' | 'shiftEnds'>): string {
  return item.shiftStarts && item.shiftEnds ? `${item.shiftStarts} – ${item.shiftEnds}` : '—';
}

/** Calendar view hides CANCELLED and NO_SHOW appointments so freed slots stay readable. */
export function calendarAppointments<T extends Pick<StaffAppointment, 'status'>>(items: readonly T[]): T[] {
  return items.filter(item => item.status !== 'CANCELLED' && item.status !== 'NO_SHOW');
}

/** Puts overlapping appointments side by side so none hides another. */
export function placeAppointments(items: readonly StaffAppointment[]): PlacedAppointment[] {
  const sorted = sortByTime(items);
  const placed: PlacedAppointment[] = [];
  let cluster: PlacedAppointment[] = [], laneEnds: number[] = [], clusterEnd = -1;
  const close = () => {
    cluster.forEach(item => { item.lanes = laneEnds.length; });
    placed.push(...cluster);
    cluster = [];
    laneEnds = [];
  };
  for (const item of sorted) {
    const start = toMinutes(item.starts), end = Math.max(toMinutes(item.ends), start + 1);
    if (cluster.length && start >= clusterEnd) close();
    let lane = laneEnds.findIndex(laneEnd => laneEnd <= start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = end;
    clusterEnd = cluster.length ? Math.max(clusterEnd, end) : end;
    cluster.push({ ...item, lane, lanes: 1 });
  }
  close();
  return placed;
}

export type AppointmentFilters = { search: string; status: AppointmentStatus | 'ALL' };
export const noFilters: AppointmentFilters = { search: '', status: 'ALL' };

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export function filterAppointments<T extends Pick<StaffAppointment, 'customerName' | 'status'>>(
  items: readonly T[],
  { search, status }: AppointmentFilters,
): T[] {
  const needle = fold(search.trim());
  return items.filter(item => (status === 'ALL' || item.status === status)
    && (!needle || fold(item.customerName).includes(needle)));
}

export const statusLabel = (status?: AppointmentStatus) => status ? appointmentStatuses[status].label : '—';

/** Hours shown on the calendar: working hours 07:00–21:00, widened when an appointment falls outside. */
export function hourRange(items: readonly Pick<StaffAppointment, 'starts' | 'ends'>[]) {
  let first = 7, last = 21;
  for (const item of items) {
    first = Math.min(first, Math.floor(toMinutes(item.starts) / 60));
    last = Math.max(last, Math.ceil(toMinutes(item.ends) / 60));
  }
  return { first, last: Math.min(last, 24) };
}

export type AppointmentActionInput = Pick<
  StaffAppointmentRecord,
  'status' | 'startAt' | 'endAt' | 'packageId' | 'orderId' | 'orderStatus' | 'paymentStatus'
>;

export type AppointmentActionState = {
  nowIso: string;
  canCheckIn: boolean;
  canMarkNoShow: boolean;
  canStart: boolean;
  canComplete: boolean;
  canCancel: boolean;
  cancelsUnpaidSingleOrder: boolean;
  needsPaymentToStart: boolean;
  pastStartWindow: boolean;
  waitingForStartWindow: boolean;
};

/**
 * Pure UTC+7 business rules governing which action buttons/notices appear in the Staff Appointment drawer.
 * Mirrors backend `checkTransition` and `entitlement` in `visit-actions.js`.
 */
export function evaluateAppointmentActions(visit: AppointmentActionInput, nowMs = Date.now()): AppointmentActionState {
  const nowIso = spaTimestamp(nowMs);
  const today = nowIso.slice(0, 10);
  const visitDate = visit.startAt.slice(0, 10);
  const orderOpen = visit.orderStatus !== 'CANCELLED';
  const isPaid = visit.paymentStatus === 'PAID' && visit.orderStatus === 'CONFIRMED';
  const cancelsUnpaidSingleOrder = visit.packageId === null && visit.orderStatus === 'PENDING' && visit.paymentStatus === 'UNPAID';
  const cancellableByOrder = visit.packageId !== null || cancelsUnpaidSingleOrder;

  const isBooked = orderOpen && visit.status === 'BOOKED';
  const isCheckedIn = orderOpen && visit.status === 'CHECKED_IN';
  const isInService = orderOpen && visit.status === 'IN_SERVICE';

  const pastStartWindow = isCheckedIn && nowIso >= visit.endAt;
  const needsPaymentToStart = isCheckedIn && !pastStartWindow && !isPaid;
  const waitingForStartWindow = isCheckedIn && !pastStartWindow && isPaid && nowIso < visit.startAt;

  return {
    nowIso,
    canCheckIn: isBooked && today === visitDate && nowIso < visit.endAt,
    canMarkNoShow: isBooked && nowIso >= visit.endAt,
    canStart: isCheckedIn && isPaid && nowIso >= visit.startAt && nowIso < visit.endAt,
    canComplete: isInService,
    canCancel: (isBooked || isCheckedIn) && cancellableByOrder,
    cancelsUnpaidSingleOrder,
    needsPaymentToStart,
    pastStartWindow,
    waitingForStartWindow,
  };
}
