import { z } from 'zod';
import { AppError } from '../../utils/AppError.js';
// Reuse the QLDA-28 password policy (8+ chars, <=72 UTF-8 bytes) without changing that module.
import { password } from '../auth/auth.validation.js';

export const ROLES = ['CUSTOMER', 'STAFF', 'ADMIN'];
const text = max => z.string().trim().min(1).max(max);
const email = z.string().trim().toLowerCase().max(254).email();
// Same mobile policy as QLDA-12 registration: accept +84/separators, store 10 digits starting with 0.
const phone = z.string().transform(v => v.replace(/[\s().-]/g, '').replace(/^\+84/, '0'))
  .pipe(z.string().regex(/^0[35789][0-9]{8}$/, 'Số di động cần 10 chữ số, đầu 03/05/07/08/09 hoặc +84 tương ứng'));
const newPassword = password.refine(v => v.trim().length > 0, 'Mật khẩu không được toàn khoảng trắng');
const integer = (min, max) => z.string().regex(/^\d+$/).transform(Number).refine(n => Number.isSafeInteger(n) && n >= min && n <= max);
const search = z.string().trim().transform(s => s.replace(/\s+/g, ' ')).pipe(z.string().max(100));

export const createAccountSchema = z.object({
  email, password: newPassword, ho_ten: text(100), sdt: phone.nullable().optional(), role: z.enum(ROLES),
}).strict();

// Email is the login identity and password belongs to the owner: neither is editable here.
export const updateAccountSchema = z.object({
  ho_ten: text(100).optional(), sdt: phone.nullable().optional(), role: z.enum(ROLES).optional(),
  trang_thai: z.union([z.literal(0), z.literal(1)]).optional(),
}).strict().refine(v => Object.keys(v).length > 0);

const listSchema = z.object({
  search: search.optional(), role: z.enum(ROLES).optional(), trang_thai: z.enum(['0', '1']).transform(Number).optional(),
  page: integer(1, 1000000).default(1), limit: integer(1, 100).default(20),
}).strict();

export function parseListQuery(input) {
  const result = listSchema.safeParse(input);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'Tham số truy vấn không hợp lệ');
  return result.data;
}

export function parseUserId(value) {
  const result = integer(1, 2147483647).safeParse(value);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'ID phải là số nguyên dương hợp lệ');
  return result.data;
}
