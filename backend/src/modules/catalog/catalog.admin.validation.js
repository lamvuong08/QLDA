import { z } from 'zod';
import { AppError } from '../../utils/AppError.js';

// QLDA-22 admin catalog input rules, mirroring the V3 columns and CHECK constraints of dichvu/goilieutrinh.
const MAX_INT = 2147483647;
const id = z.number().int().min(1).max(MAX_INT);
const text = max => z.string().trim().min(1).max(max);
// Optional long text: empty or whitespace-only becomes NULL. TEXT columns are capped well below 64 KB.
const optionalText = max => z.string().trim().max(max).transform(v => v || null).nullable().optional();
const status = z.union([z.literal(0), z.literal(1)]);
// DECIMAL(15,2) > 0: a string with at most 2 decimals, or a whole number (the admin UI sends VND integers).
const money = z.union([
  z.string().trim().regex(/^\d{1,13}(?:\.\d{1,2})?$/),
  z.number().int().min(1).max(9_999_999_999_999).transform(String),
]).refine(v => Number(v) > 0, 'Giá phải lớn hơn 0');
const image = z.string().trim().max(500).url().refine(v => ['http:', 'https:'].includes(new URL(v).protocol)).nullable().optional();

const serviceFields = {
  danhmuc_id: id,
  ten_dich_vu: text(150),
  mo_ta_ngan: optionalText(500),
  mo_ta_chi_tiet: optionalText(5000),
  loi_ich: optionalText(5000),
  quy_trinh: optionalText(5000),
  luu_y: optionalText(5000),
  don_gia: money,
  thoi_luong: z.number().int().min(1).max(1440),
  hinh_anh: image,
  trang_thai: status.optional(),
};
const packageFields = {
  dichvu_id: id,
  ten_goi: text(150),
  mo_ta: optionalText(5000),
  so_buoi: z.number().int().min(2).max(1000),
  don_gia: money,
  thoi_han_ngay: z.number().int().min(1).max(3650),
  chinh_sach: optionalText(5000),
  hinh_anh: image,
  trang_thai: status.optional(),
};
const partial = fields => z.object(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.optional()]))).strict()
  .refine(v => Object.keys(v).length > 0, 'Cần ít nhất một trường cần cập nhật');

export const createServiceSchema = z.object(serviceFields).strict();
export const updateServiceSchema = partial(serviceFields);
export const createPackageSchema = z.object(packageFields).strict();
export const updatePackageSchema = partial(packageFields);

const queryInt = (min, max) => z.string().regex(/^\d+$/).transform(Number).refine(n => Number.isSafeInteger(n) && n >= min && n <= max);
const search = z.string().trim().transform(s => s.replace(/\s+/g, ' ')).pipe(z.string().max(100));
const listBase = {
  search: search.optional(),
  trang_thai: z.enum(['0', '1']).transform(Number).optional(),
  page: queryInt(1, 1000000).default(1),
  limit: queryInt(1, 100).default(20),
};
const listSchemas = {
  services: z.object({ ...listBase, category_id: queryInt(1, MAX_INT).optional() }).strict(),
  packages: z.object({ ...listBase, service_id: queryInt(1, MAX_INT).optional() }).strict(),
};

export function parseAdminQuery(kind, input) {
  const result = listSchemas[kind].safeParse(input);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'Tham số truy vấn không hợp lệ');
  return result.data;
}

export function parseAdminId(value) {
  const result = queryInt(1, MAX_INT).safeParse(value);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'ID phải là số nguyên dương hợp lệ');
  return result.data;
}
