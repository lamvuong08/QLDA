import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, PAYMENT_METHODS } from '../orders/orders.constants.js';

const positiveId = z.coerce.number().int().positive();
const dateOnly = z.iso.date();

export const paymentIdParams = z.object({ id: positiveId });

// Khach: chi loc theo ngay thu tien va phuong thuc
export const listMyPaymentsQuery = z.object({
  phuong_thuc: z.enum(PAYMENT_METHODS).optional(),
  tu_ngay: dateOnly.optional(),
  den_ngay: dateOnly.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

// Nhan vien / quan tri: them loc theo nhan vien thu va ma thanh toan / ma don
// (ma_thanh_toan, ma_don_hang deu VARCHAR(50))
export const listPaymentsQuery = listMyPaymentsQuery.extend({
  nhanvien_id: positiveId.optional(),
  ma: z.string().trim().min(1).max(50).optional(),
});
