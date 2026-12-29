import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  ORDER_STATUS,
  PAYMENT_METHODS,
} from './orders.constants.js';

const positiveId = z.coerce.number().int().positive();
const queryInteger = max => z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(max));
const maxInt = 2_147_483_647;

/** Chuoi tuy chon: cat khoang trang, chuoi rong -> null. */
const optionalText = (maxLength) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .nullish()
    .transform((value) => value || null);

export const orderIdParams = z.object({ id: queryInteger(maxInt) });

// Mot lan dang ky online = mot muc: dich vu le (khong goi_id) hoac mua goi (co goi_id).
export const createOrderBody = z.object({
  dichvu_id: positiveId,
  goi_id: positiveId.nullish().transform((value) => value ?? null),
  ghi_chu: optionalText(1000),
});

const orderBodyId = z.number().int().min(1).max(maxInt);
export const staffPackageOrderBody = z.strictObject({
  customer_id: orderBodyId,
  goi_id: orderBodyId,
  ghi_chu: optionalText(1000),
});

export const cancelOrderBody = z.strictObject({
  ly_do_huy: z.string().trim().min(1).max(500),
});

export const confirmPaymentBody = z.strictObject({
  phuong_thuc: z.enum(PAYMENT_METHODS),
  ghi_chu: optionalText(1000),
});

const dateOnly = z.iso.date().refine(date => date >= '1000-01-01' && date <= '9999-12-30');

const orderFilters = {
  trang_thai: z.enum(Object.values(ORDER_STATUS)).optional(),
  tu_ngay: dateOnly.optional(),
  den_ngay: dateOnly.optional(),
  page: queryInteger(maxInt).default(1),
  limit: queryInteger(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
};

export const listMyOrdersQuery = z.strictObject(orderFilters).refine(
  ({ tu_ngay, den_ngay }) => !tu_ngay || !den_ngay || tu_ngay <= den_ngay,
);

const search = z.string().trim().transform(s => s.replace(/\s+/g, ' ')).pipe(z.string().max(100));

// QLDA-51: danh sach cho STAFF/ADMIN. Strict nhu /my: tham so la, mang hoac lap lai -> 400. QLDA-52 them search.
export const listOrdersQuery = z.strictObject({ ...orderFilters, user_id: queryInteger(maxInt).optional(), search: search.optional() }).refine(
  ({ tu_ngay, den_ngay }) => !tu_ngay || !den_ngay || tu_ngay <= den_ngay,
);

// QLDA-52: quay tim khach de lap don ban goi.
export const customerSearchQuery = z.strictObject({ search: z.string().trim().max(100).optional(), limit: queryInteger(50).default(20) });
