/** serviceId is the real numeric catalog ID (dichvu_id) as a string, as carried in the URL. */
export type BookingSelection = { serviceId: string; date: string; time: string };

// The booking API offers starts on the hour or half hour (QLDA-30).
const slotTime = /^(?:[01]\d|2[0-3]):(?:00|30)$/;
const serviceIdPattern = /^[1-9]\d{0,9}$/;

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

/** True when the start is strictly in the future in Vietnam time. */
export function isFutureSlot(date: string, time: string, now = new Date()) {
  const current = spaNow(now);
  return isDate(date) && slotTime.test(time) && (date > current.date || (date === current.date && time > current.time));
}

/** Server slots that are still in the future; the list may be minutes old while the page stays open. */
export function futureTimes(date: string, times: readonly string[], now = new Date()) {
  return times.filter(time => isFutureSlot(date, time, now));
}

export function groupTimes(times: readonly string[]) {
  return [
    { label: 'Buổi sáng', times: times.filter(time => time < '12:00') },
    { label: 'Buổi chiều', times: times.filter(time => time >= '12:00' && time < '18:00') },
    { label: 'Buổi tối', times: times.filter(time => time >= '18:00') },
  ].filter(group => group.times.length > 0);
}

/** Starting state from the URL: known service (else the first), today or a later date, and the requested time if well-formed. */
export function initialSelection(params: URLSearchParams, serviceIds: readonly string[], now = new Date()): BookingSelection {
  const today = spaNow(now).date;
  const requestedDate = params.get('date') ?? '';
  const requestedService = params.get('service') ?? '';
  const time = params.get('time') ?? '';
  return {
    serviceId: serviceIds.includes(requestedService) ? requestedService : serviceIds[0] ?? '',
    date: isDate(requestedDate) && requestedDate >= today ? requestedDate : today,
    time: slotTime.test(time) ? time : '',
  };
}

/** Shape check for the confirmation URL. Availability is decided by the server when booking. */
export function parseSelection(params: URLSearchParams, now = new Date()): BookingSelection | null {
  const serviceId = params.get('service') ?? '';
  const date = params.get('date') ?? '';
  const time = params.get('time') ?? '';
  return serviceIdPattern.test(serviceId) && isFutureSlot(date, time, now) ? { serviceId, date, time } : null;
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
