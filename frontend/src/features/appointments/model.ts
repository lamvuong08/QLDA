// These lichhen enum values are the states represented by the current customer
// screens. CONFIRMED belongs to donhang, not to appointments.
export type AppointmentStatus = 'BOOKED' | 'COMPLETED' | 'CANCELLED';
export type AppointmentTab = 'upcoming' | 'completed' | 'cancelled';
export type Appointment = {
  id: string;
  service: string;
  date: string; // YYYY-MM-DD, Vietnam local date.
  time: string;
  status: AppointmentStatus;
  durationMinutes?: number;
  endTime?: string;
  staffName?: string;
  roomName?: string;
  price?: string;
  cancellationAllowed?: boolean;
};

export type AppointmentLoader = (signal: AbortSignal) => Promise<readonly Appointment[]>;
export type AppointmentsState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: readonly Appointment[] };

export const appointmentStatuses = {
  BOOKED: { label: 'Đã đặt lịch', tone: 'booked' },
  COMPLETED: { label: 'Đã hoàn thành', tone: 'completed' },
  CANCELLED: { label: 'Đã hủy', tone: 'cancelled' },
} as const;

export const appointmentTabs: readonly { id: AppointmentTab; label: string; status: AppointmentStatus }[] = [
  { id: 'upcoming', label: 'Sắp tới', status: 'BOOKED' },
  { id: 'completed', label: 'Đã hoàn thành', status: 'COMPLETED' },
  { id: 'cancelled', label: 'Đã hủy', status: 'CANCELLED' },
];

export function appointmentsForTab(items: readonly Appointment[], tab: AppointmentTab) {
  const status = appointmentTabs.find(item => item.id === tab)!.status;
  return items.filter(item => item.status === status).sort((left, right) => {
    const comparison = `${left.date}T${left.time}`.localeCompare(`${right.date}T${right.time}`);
    return (tab === 'upcoming' ? comparison : -comparison) || left.id.localeCompare(right.id);
  });
}

export function appointmentCounts(items: readonly Appointment[]) {
  return Object.fromEntries(appointmentTabs.map(tab => [tab.id, items.filter(item => item.status === tab.status).length])) as Record<AppointmentTab, number>;
}

// A real adapter must obtain cancellation eligibility from BE; do not invent
// time limits. The UI always excludes completed/cancelled appointments.
export const canCancelAppointment = (item: Appointment) => item.status === 'BOOKED' && item.cancellationAllowed === true;
export const appointmentHref = (id: string) => '/lich-hen/' + encodeURIComponent(id);
export const displayAppointmentDate = (date: string) => date.split('-').reverse().join('/');
export const calendarDate = (date: string) => {
  const [year, month, day] = date.split('-');
  return { day, monthYear: `THÁNG ${Number(month)} · ${year}` };
};
