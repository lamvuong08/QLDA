import { occupies, sortAppointments } from './appointments.ts';
import type { ListedShift, ShiftAppointment } from './appointments.ts';
import type { StaffOption } from './shifts.ts';

/** Minutes since midnight. */
export type Span = { from: number; to: number };
export type TimelineCard = Span & { item: ShiftAppointment; shift: ListedShift; lane: number };
export type TimelineRow = {
  key: string; name: string; shifts: ListedShift[]; cards: TimelineCard[]; lanes: number;
  gaps: Span[]; freeMinutes: number;
};

export function minutesOf(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

const span = ({ starts, ends }: { starts: string; ends: string }): Span => ({ from: minutesOf(starts), to: minutesOf(ends) });

export function durationText(minutes: number) {
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  return [hours && `${hours} giờ`, rest && `${rest} phút`].filter(Boolean).join(' ') || '0 phút';
}

/** Time in the shift that no appointment occupies. Unknown (empty) when the shift is off or its appointments did not load. */
export function freeGaps(shift: ListedShift): Span[] {
  if (!shift.active || !shift.appointments) return [];
  const { from, to } = span(shift), gaps: Span[] = [];
  let cursor = from;
  for (const item of sortAppointments(shift.appointments.filter(occupies))) {
    const busy = span(item);
    if (busy.from > cursor) gaps.push({ from: cursor, to: Math.min(busy.from, to) });
    cursor = Math.max(cursor, busy.to);
    if (cursor >= to) break;
  }
  if (cursor < to) gaps.push({ from: cursor, to });
  return gaps;
}

/** One line of the grid. Appointments that clash are placed in separate lanes so both stay visible. */
export function timelineRow(key: string, name: string, shifts: ListedShift[]): TimelineRow {
  const own = [...shifts].sort((a, b) => a.starts.localeCompare(b.starts));
  const laneEnds: number[] = [];
  const cards = own.flatMap(shift => (shift.appointments ?? []).map(item => ({ item, shift, ...span(item) })))
    .sort((a, b) => a.from - b.from || a.to - b.to || a.item.id - b.item.id)
    .map(card => {
      const free = laneEnds.findIndex(end => end <= card.from);
      const lane = free < 0 ? laneEnds.length : free;
      laneEnds[lane] = card.to;
      return { ...card, lane };
    });
  const gaps = own.flatMap(freeGaps);
  return { key, name, shifts: own, cards, lanes: Math.max(1, laneEnds.length), gaps, freeMinutes: gaps.reduce((sum, gap) => sum + gap.to - gap.from, 0) };
}

/** One row per staff member for that day. */
export function timelineRows(allShifts: ListedShift[], staff: StaffOption[], date: string): TimelineRow[] {
  const shifts = allShifts.filter(shift => shift.date === date);
  const names = new Map(staff.map(item => [item.id, item.name]));
  // Someone locked after the shift was created is no longer in the active staff list.
  for (const shift of shifts) if (!names.has(shift.staffId)) names.set(shift.staffId, shift.staffName);
  return [...names].map(([id, name]) => timelineRow(String(id), name, shifts.filter(shift => shift.staffId === id)));
}

/** Totals of a week. `appointments` is null when any shift's list did not load, so a partial count is never shown as the total. */
export function shiftTotals(shifts: ListedShift[]) {
  return {
    shifts: shifts.length,
    appointments: shifts.some(shift => !shift.appointments) ? null : shifts.reduce((sum, shift) => sum + (shift.appointments?.length ?? 0), 0),
    minutes: shifts.map(span).reduce((sum, { from, to }) => sum + to - from, 0),
  };
}

/** Whole hours from the first shift to the last one, wide enough for appointments outside a shift. */
export function timelineRange(rows: TimelineRow[]): Span | null {
  const spans = rows.flatMap(row => [...row.shifts.map(span), ...row.cards]);
  if (!spans.length) return null;
  return {
    from: Math.floor(Math.min(...spans.map(item => item.from)) / 60) * 60,
    to: Math.ceil(Math.max(...spans.map(item => item.to)) / 60) * 60,
  };
}
