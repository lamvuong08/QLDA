import { z } from 'zod';
import { AppError } from '../../utils/AppError.js';
const integer = (min, max) => z.string().regex(/^\d+$/).transform(Number).refine(n => Number.isSafeInteger(n) && n >= min && n <= max);
const id = integer(1, 2147483647);
const money = z.string().regex(/^\d{1,13}(?:\.\d{1,2})?$/);
export const cents = value => { const [a, b = ''] = value.split('.'); return BigInt(a) * 100n + BigInt(b.padEnd(2, '0')); };
const search = z.string().trim().transform(s => s.replace(/\s+/g, ' ')).pipe(z.string().max(100));
export function parseQuery(kind, input) {
  const common = { search: search.optional(), page: integer(1, 1000000).default(1), limit: integer(1, 100).default(12) };
  const filters = {
    category_id: id.optional(), min_price: money.optional(), max_price: money.optional(),
    min_duration: integer(0, 1440).optional(), max_duration: integer(0, 1440).optional(),
    sort_by: z.enum(kind === 'packages' ? ['name','price','duration','sessions','newest'] : ['name','price','duration','newest']).default('newest'),
    sort_order: z.enum(['asc','desc']).default('desc'),
  };
  const extra = kind === 'packages' ? { service_id: id.optional(), min_sessions: integer(0, 2147483647).optional(), max_sessions: integer(0, 2147483647).optional() } : {};
  const result = z.object({ ...common, ...(kind === 'categories' ? {} : filters), ...extra }).strict().safeParse(input);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'Tham số truy vấn không hợp lệ');
  const q = result.data;
  for (const name of ['price','duration','sessions']) {
    const a = q[`min_${name}`], b = q[`max_${name}`];
    if (a !== undefined && b !== undefined && (name === 'price' ? cents(a) > cents(b) : a > b)) throw new AppError(400, 'VALIDATION_ERROR', 'Giá trị tối thiểu không được lớn hơn tối đa');
  }
  return q;
}
export function parseId(value) {
  const r = id.safeParse(value);
  if (!r.success) throw new AppError(400, 'VALIDATION_ERROR', 'ID phải là số nguyên dương hợp lệ');
  return r.data;
}
