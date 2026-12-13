// These lichhen enum values are the states represented by the current customer
// screens. CONFIRMED belongs to donhang, not to appointments.
export type AppointmentStatus = keyof typeof appointmentStatuses;
export type AppointmentTab = 'upcoming' | 'completed' | 'cancelled';
export type Appointment = {
  id: string;
  code: string;
  service: string;
  date: string; // YYYY-MM-DD, Vietnam local date.
  time: string;
  status: AppointmentStatus;
  durationMinutes?: number;
  endTime?: string;
  staffName?: string;
  price?: string;
  cancellationAllowed?: boolean;
};

export type AppointmentLoader = (signal: AbortSignal) => Promise<readonly Appointment[]>;
export type AppointmentsState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: readonly Appointment[] };

export const appointmentStatuses = {
  BOOKED: { label: 'Đã đặt lịch', tone: 'booked' },
  CHECKED_IN: { label: 'Đã tiếp nhận', tone: 'booked' },
  IN_SERVICE: { label: 'Đang thực hiện', tone: 'booked' },
  NO_SHOW: { label: 'Không đến', tone: 'cancelled' },
  COMPLETED: { label: 'Đã hoàn thành', tone: 'completed' },
  CANCELLED: { label: 'Đã hủy', tone: 'cancelled' },
} as const;

export const appointmentTabs: readonly { id: AppointmentTab; label: string; statuses: readonly AppointmentStatus[] }[] = [
  { id: 'upcoming', label: 'Sắp tới', statuses: ['BOOKED', 'CHECKED_IN', 'IN_SERVICE'] },
  { id: 'completed', label: 'Đã kết thúc', statuses: ['COMPLETED', 'NO_SHOW'] },
  { id: 'cancelled', label: 'Đã hủy', statuses: ['CANCELLED'] },
];

export function appointmentsForTab(items: readonly Appointment[], tab: AppointmentTab) {
  const statuses = appointmentTabs.find(item => item.id === tab)!.statuses;
  return items.filter(item => statuses.includes(item.status)).sort((left, right) => {
    const comparison = `${left.date}T${left.time}`.localeCompare(`${right.date}T${right.time}`);
    return (tab === 'upcoming' ? comparison : -comparison) || left.id.localeCompare(right.id);
  });
}

export function appointmentCounts(items: readonly Appointment[]) {
  return Object.fromEntries(appointmentTabs.map(tab => [tab.id, items.filter(item => tab.statuses.includes(item.status)).length])) as Record<AppointmentTab, number>;
}

// Backend supplies eligibility and rechecks it on every cancellation.
export const canCancelAppointment = (item: Appointment) => item.status === 'BOOKED' && item.cancellationAllowed === true;
export const appointmentHref = (id: string) => '/lich-hen/' + encodeURIComponent(id);
export const displayAppointmentDate = (date: string) => date.split('-').reverse().join('/');
export const calendarDate = (date: string) => {
  const [year, month, day] = date.split('-');
  return { day, monthYear: `THÁNG ${Number(month)} · ${year}` };
};
