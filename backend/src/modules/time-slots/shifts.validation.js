import { z } from 'zod';
import { AppError } from '../../utils/AppError.js';
import { localDateIsValid } from '../appointments/appointment-time.js';

export const MAX_RANGE_DAYS = 31;
const DAY_MS = 86_400_000;
const id = z.number().int().min(1).max(2147483647);
const date = z.string().refine(localDateIsValid);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const toDay = value => Date.parse(value + 'T00:00:00Z') / DAY_MS;
const rangeIsValid = ({ from, to }) => toDay(to) >= toDay(from) && toDay(to) - toDay(from) < MAX_RANGE_DAYS;

const listQuery = z.object({
  from: date, to: date,
  staff_id: z.string().regex(/^\d+$/).transform(Number).pipe(id).optional(),
}).strict().refine(rangeIsValid);

// Strict: a staff_id sent by staff is rejected instead of silently ignored.
const ownQuery = z.object({ from: date, to: date }).strict().refine(rangeIsValid);

export const createShiftsSchema = z.object({
  staff_ids: z.array(id).min(1).max(50).transform(ids => [...new Set(ids)].sort((a, b) => a - b)),
  from: date, to: date,
  // ISO weekday: 1 = Monday ... 7 = Sunday.
  weekdays: z.array(z.number().int().min(1).max(7)).min(1).max(7),
  starts: time, ends: time,
}).strict().refine(rangeIsValid).refine(v => v.starts < v.ends);

export const updateShiftSchema = z.object({
  starts: time.optional(), ends: time.optional(), active: z.boolean().optional(),
}).strict().refine(v => Object.keys(v).length > 0);

// The replacements the admin saw in the preview; the server refuses to apply a different plan.
export const leaveSchema = z.object({
  replacements: z.array(z.object({ appointment_id: id, staff_id: id }).strict()).max(200),
}).strict();

function parseRange(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', `Khoảng ngày không hợp lệ (tối đa ${MAX_RANGE_DAYS} ngày)`);
  return result.data;
}

export const parseShiftQuery = input => parseRange(listQuery, input);
export const parseOwnShiftQuery = input => parseRange(ownQuery, input);

export function parseShiftId(value) {
  const result = z.string().regex(/^\d+$/).transform(Number).pipe(id).safeParse(value);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'ID phải là số nguyên dương hợp lệ');
  return result.data;
}

export function datesInRange(from, to, weekdays) {
  const dates = [];
  for (let day = toDay(from); day <= toDay(to); day++) {
    const value = new Date(day * DAY_MS);
    if (weekdays.includes(value.getUTCDay() || 7)) dates.push(value.toISOString().slice(0, 10));
  }
  return dates;
}
