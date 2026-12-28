import { appointmentStatuses } from '../admin-shifts/appointments.ts';
import type { AppointmentStatus } from '../admin-shifts/appointments.ts';
import type { ListedShift } from '../admin-shifts/appointments.ts';

/** One appointment of the signed-in staff member, as returned by GET /api/staff/shifts. */
export type StaffAppointment = {
  id: number; date: string; starts: string; ends: string; customerName: string; serviceName: string;
  /** The staff endpoint does not return the status yet; it is never guessed. */
  status?: AppointmentStatus;
  shiftStarts: string; shiftEnds: string;
};
export type PlacedAppointment = StaffAppointment & { lane: number; lanes: number };

export const statusOrder = Object.keys(appointmentStatuses) as AppointmentStatus[];
export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const durationMinutes = (item: Pick<StaffAppointment, 'starts' | 'ends'>) => toMinutes(item.ends) - toMinutes(item.starts);

export function sortByTime<T extends StaffAppointment>(items: T[]) {
  return [...items].sort((a, b) => a.date.localeCompare(b.date) || a.starts.localeCompare(b.starts) || a.ends.localeCompare(b.ends) || a.id - b.id);
}

/** Flattens the shifts into appointments. `null` appointments (unusable server data) are reported through `incomplete`. */
export function appointmentsFromShifts(shifts: ListedShift[]) {
  const seen = new Set<number>();
  const items: StaffAppointment[] = [];
  let incomplete = false;
  for (const shift of shifts) {
    if (!shift.appointments) { incomplete = true; continue; }
    for (const item of shift.appointments) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      items.push({ ...item, date: shift.date, shiftStarts: shift.starts, shiftEnds: shift.ends });
    }
  }
  return { items: sortByTime(items), incomplete };
}

/** Puts overlapping appointments side by side so none hides another. */
export function placeAppointments(items: StaffAppointment[]): PlacedAppointment[] {
  const sorted = sortByTime(items);
  const placed: PlacedAppointment[] = [];
  let cluster: PlacedAppointment[] = [], laneEnds: number[] = [], clusterEnd = -1;
  const close = () => { cluster.forEach(item => { item.lanes = laneEnds.length; }); placed.push(...cluster); cluster = []; laneEnds = []; };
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

/** True when the server sent a status for at least one appointment. */
export const hasStatuses = (items: StaffAppointment[]) => items.some(item => item.status);

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export function filterAppointments(items: StaffAppointment[], { search, status }: AppointmentFilters) {
  const needle = fold(search.trim());
  return items.filter(item => (status === 'ALL' || item.status === status)
    && (!needle || fold(item.customerName).includes(needle)));
}

export const statusLabel = (status?: AppointmentStatus) => status ? appointmentStatuses[status].label : 'Chưa có trạng thái';

/** Hours shown on the calendar: working hours 07:00–21:00, widened when an appointment falls outside. */
export function hourRange(items: StaffAppointment[]) {
  let first = 7, last = 21;
  for (const item of items) {
    first = Math.min(first, Math.floor(toMinutes(item.starts) / 60));
    last = Math.max(last, Math.ceil(toMinutes(item.ends) / 60));
  }
  return { first, last: Math.min(last, 24) };
}
