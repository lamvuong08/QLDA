import type { Shift } from './shifts.ts';

/** Values of lichhen.trang_thai. The table has no "waiting for confirmation" state: a booking is confirmed at once. */
export const appointmentStatuses = {
  BOOKED: { label: 'Đã xác nhận', variant: 'blue' },
  CHECKED_IN: { label: 'Đã tiếp nhận', variant: 'blue' },
  IN_SERVICE: { label: 'Đang thực hiện', variant: 'teal' },
  COMPLETED: { label: 'Hoàn thành', variant: 'success' },
  CANCELLED: { label: 'Đã hủy', variant: 'error' },
  NO_SHOW: { label: 'Không đến', variant: 'neutral' },
} as const;
export type AppointmentStatus = keyof typeof appointmentStatuses;

export type ShiftAppointment = {
  id: number; starts: string; ends: string; customerName: string; serviceName: string;
  /** Missing while GET /api/admin/shifts does not return it; never guessed. */
  status?: AppointmentStatus;
};
/** `null` means the server sent no usable appointment list, which is different from an empty one. */
export type ListedShift = Shift & { appointments: ShiftAppointment[] | null };

export function sortAppointments(items: ShiftAppointment[]) {
  return [...items].sort((a, b) => a.starts.localeCompare(b.starts) || a.ends.localeCompare(b.ends) || a.id - b.id);
}

export const occupies = (item: ShiftAppointment) => item.status !== 'CANCELLED' && item.status !== 'NO_SHOW';

/** IDs of appointments that clash with another one, or do not fit in the shift. */
export function appointmentWarnings(shift: Pick<Shift, 'starts' | 'ends'>, appointments: ShiftAppointment[]) {
  const items = appointments.filter(occupies);
  return {
    overlapping: new Set(items.filter(item => items.some(other =>
      other.id !== item.id && item.starts < other.ends && item.ends > other.starts)).map(item => item.id)),
    outside: new Set(items.filter(item => item.starts < shift.starts || item.ends > shift.ends).map(item => item.id)),
  };
}
