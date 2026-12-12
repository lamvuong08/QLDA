import type { Appointment, AppointmentLoader } from './model.ts';

function vietnamToday() {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = (name: string) => parts.find(part => part.type === name)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function createAppointmentExamples(today = vietnamToday()): readonly Appointment[] {
  const dateAt = (offset: number) => {
    const date = new Date(`${today}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  // Existing Figma examples, isolated from real account/booking data. Relative
  // dates keep the upcoming sample in the future. Unknown fields stay absent.
  return [
    {
      id: 'LH-001', service: 'Massage thư giãn', date: dateAt(2), time: '09:00', status: 'BOOKED',
      durationMinutes: 60, endTime: '10:00', staffName: 'Nguyễn An', roomName: 'Phòng 01', price: '450.000 đ', cancellationAllowed: true,
    },
    { id: 'LH-002', service: 'Dưỡng sinh', date: dateAt(-8), time: '14:00', status: 'COMPLETED' },
    { id: 'LH-003', service: 'Chăm sóc da', date: dateAt(-11), time: '10:30', status: 'CANCELLED' },
  ];
}

// No invented endpoint or artificial delay. Replace this source when a
// customer appointment API contract is available in BE.
export const loadAppointments: AppointmentLoader = async signal => {
  signal.throwIfAborted();
  return createAppointmentExamples();
};
