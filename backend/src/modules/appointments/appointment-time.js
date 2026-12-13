const offset = 7 * 60 * 60 * 1000;
export const minute = 60_000;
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
