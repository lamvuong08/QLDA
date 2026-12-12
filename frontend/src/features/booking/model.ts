export type BookingSelection = { serviceId: string; date: string; time: string };
export type DemoReceipt = BookingSelection & { mode: 'demo'; id: string };
export const receiptKey = 'an-moc:demo-booking:v1';
export const timeSlots = Array.from({ length: 28 }, (_, index) => {
  const minutes = 9 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});
// Group the existing mock slots without changing the offered interval or hours.
export const timeSlotGroups = [
  { label: 'Buổi sáng', times: timeSlots.filter(time => time < '12:00') },
  { label: 'Buổi chiều', times: timeSlots.filter(time => time >= '12:00' && time < '18:00') },
  { label: 'Buổi tối', times: timeSlots.filter(time => time >= '18:00') },
];
// Illustrative availability from C10/M07, not the spa's live inventory.
const occupiedSlots = new Set(['11:00', '11:30', '13:00', '13:30', '15:00', '15:30']);

export function spaNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const part = (name: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === name)!.value;
  return { date: `${part('year')}-${part('month')}-${part('day')}`, time: `${part('hour')}:${part('minute')}` };
}

export function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function slotState(date: string, time: string, now = new Date()): 'available' | 'occupied' | 'past' {
  const current = spaNow(now);
  if (!isDate(date) || date < current.date || (date === current.date && time <= current.time)) return 'past';
  return timeSlots.includes(time) && !occupiedSlots.has(time) ? 'available' : 'occupied';
}

export function availableSlots(date: string, now = new Date()) {
  return timeSlots.filter(time => slotState(date, time, now) === 'available');
}

export function initialSelection(params: URLSearchParams, serviceIds: readonly string[], now = new Date()): BookingSelection {
  const today = spaNow(now).date;
  const nextDay = new Date(`${today}T00:00:00Z`);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  const defaultDate = availableSlots(today, now).length ? today : nextDay.toISOString().slice(0, 10);
  const requested = params.get('date') ?? '';
  const date = isDate(requested) && requested >= today ? requested : defaultDate;
  const serviceId = serviceIds.includes(params.get('service') ?? '') ? params.get('service')! : serviceIds[0];
  const time = params.get('time') ?? '';
  return { serviceId, date, time: slotState(date, time, now) === 'available' ? time : availableSlots(date, now)[0] ?? '' };
}

export function parseSelection(params: URLSearchParams, serviceIds: readonly string[], now = new Date()): BookingSelection | null {
  const serviceId = params.get('service') ?? '';
  const date = params.get('date') ?? '';
  const time = params.get('time') ?? '';
  return serviceIds.includes(serviceId) && slotState(date, time, now) === 'available' ? { serviceId, date, time } : null;
}

export function bookingHref(path: string, selection: BookingSelection) {
  return `${path}?${new URLSearchParams({ service: selection.serviceId, date: selection.date, time: selection.time })}`;
}

export function displayDate(date: string, weekday = false) {
  return new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC', ...(weekday ? { weekday: 'long' as const } : {}), day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${date}T00:00:00Z`));
}

export function endTime(time: string, duration: number) {
  const [hours, minutes] = time.split(':').map(Number);
  const end = hours * 60 + minutes + duration;
  return `${String(Math.floor(end / 60) % 24).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
}

export function readReceipt(storage: Pick<Storage, 'getItem'>, serviceIds: readonly string[]): DemoReceipt | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(receiptKey) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const item = value as Partial<DemoReceipt>;
    if (item.mode !== 'demo' || typeof item.id !== 'string' || !/^LH-DEMO-[A-Z0-9-]+$/.test(item.id)) return null;
    if (typeof item.serviceId !== 'string' || !serviceIds.includes(item.serviceId) || typeof item.date !== 'string' || !isDate(item.date) || typeof item.time !== 'string' || !timeSlots.includes(item.time)) return null;
    return { mode: 'demo', id: item.id, serviceId: item.serviceId, date: item.date, time: item.time };
  } catch { return null; }
}

export function saveReceipt(storage: Pick<Storage, 'setItem'>, selection: BookingSelection, id: string) {
  // Never persist the contact form, credentials or role claims.
  storage.setItem(receiptKey, JSON.stringify({ mode: 'demo', id, serviceId: selection.serviceId, date: selection.date, time: selection.time }));
}
