const offset = 7 * 60 * 60 * 1000;
export const minute = 60_000;
const slotStep = 30 * minute;
export const timeZone = 'Asia/Ho_Chi_Minh';

export function fromLocal(date, time = '00:00:00') {
  return Date.parse(date + 'T' + time + '+07:00');
}

export function toSql(ms) {
  return new Date(ms + offset).toISOString().slice(0, 19).replace('T', ' ');
}

export function fromSql(text) {
  return Date.parse(text.replace(' ', 'T') + '+07:00');
}

export function toApi(text) {
  return text.replace(' ', 'T') + '+07:00';
}

export function localDateIsValid(value) {
  const ms = fromLocal(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '1000-01-01' &&
    value <= '9999-12-30' && Number.isFinite(ms) && toSql(ms).slice(0, 10) === value;
}

export function overlaps(start, end, existingStart, existingEnd) {
  return existingStart < end && existingEnd > start;
}

/** Number of appointments per staff ID. */
export function countByStaff(appointments) {
  const load = new Map();
  for (const { staffId } of appointments) load.set(staffId, (load.get(staffId) ?? 0) + 1);
  return load;
}

export function leastBusy(staffIds, load) {
  return [...staffIds].sort((a, b) => (load.get(a) ?? 0) - (load.get(b) ?? 0) || a - b);
}

export function availableStarts(date, durationMinutes, shifts, appointments, now) {
  const dayStart = fromLocal(date);
  const duration = durationMinutes * minute;
  const occupied = new Map();
  for (const row of appointments) {
    const intervals = occupied.get(row.staffId) ?? [];
    intervals.push([fromSql(row.starts), fromSql(row.ends)]);
    occupied.set(row.staffId, intervals);
  }
  const starts = new Set();
  for (const shift of shifts) {
    const start = fromLocal(date, shift.starts);
    const end = fromLocal(date, shift.ends);
    const first = dayStart + Math.ceil((start - dayStart) / slotStep) * slotStep;
    for (let time = first; time + duration <= end; time += slotStep) {
      if (time > now && !(occupied.get(shift.staffId) ?? []).some(([a, b]) => overlaps(time, time + duration, a, b))) {
        starts.add(time);
      }
    }
  }
  return [...starts].sort((a, b) => a - b);
}
