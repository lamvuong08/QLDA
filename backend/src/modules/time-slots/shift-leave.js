import { countByStaff, leastBusy, overlaps } from '../appointments/appointment-time.js';

export const covers = (shift, item) => shift.starts <= item.starts.slice(11, 19) && shift.ends >= item.ends.slice(11, 19);

/**
 * Finds a replacement for every appointment left open when `shift` is cancelled.
 * `shifts` are the active shifts of the other active staff that day; `appointments` are the day's
 * appointments that occupy any of these staff. Times are SQL text in Vietnam time, so they compare as strings.
 */
export function planLeave(shift, shifts, appointments, now) {
  const load = countByStaff(appointments);
  const taken = [...appointments];
  return appointments
    .filter(item => item.staffId === shift.staffId && item.status !== 'COMPLETED' && covers(shift, item))
    // A finished time slot stays with the person who worked it.
    .filter(item => item.status !== 'BOOKED' || item.ends > now)
    .sort((a, b) => a.starts.localeCompare(b.starts) || a.id - b.id)
    .map(item => {
      if (item.status !== 'BOOKED' || item.starts <= now) return { item, staffId: null, reason: 'IN_PROGRESS' };
      const free = new Set(shifts.filter(other => covers(other, item) && !taken.some(busy =>
        busy.staffId === other.staffId && overlaps(item.starts, item.ends, busy.starts, busy.ends))).map(other => other.staffId));
      const [staffId] = leastBusy(free, load);
      if (!staffId) return { item, staffId: null, reason: 'NO_STAFF' };
      taken.push({ ...item, staffId });
      load.set(staffId, (load.get(staffId) ?? 0) + 1);
      return { item, staffId, reason: null };
    });
}
