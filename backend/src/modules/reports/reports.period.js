// QLDA-24: date-only arithmetic on 'YYYY-MM-DD' (Vietnam calendar days), independent of the server time zone.
const dayMs = 86_400_000;
const parse = date => Date.parse(date + 'T00:00:00Z');
const format = ms => new Date(ms).toISOString().slice(0, 10);

export const addDays = (date, days) => format(parse(date) + days * dayMs);
export const daysInclusive = (from, to) => (parse(to) - parse(from)) / dayMs + 1;

/** Monday–Sunday weeks covering [from, to]; the first and last week are cut to the requested range. */
export function weeksBetween(from, to) {
  const weeks = [];
  for (let start = from; start <= to;) {
    const daysToSunday = (7 - new Date(parse(start)).getUTCDay()) % 7;
    const sunday = addDays(start, daysToSunday);
    const end = sunday < to ? sunday : to;
    weeks.push({ index: weeks.length + 1, from: start, to: end });
    start = addDays(end, 1);
  }
  return weeks;
}
