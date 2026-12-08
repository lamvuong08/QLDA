import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  ORDER_STATUS,
  PAYMENT_METHODS,
} from './orders.constants.js';

const positiveId = z.coerce.number().int().positive();

/** Chuoi tuy chon: cat khoang trang, chuoi rong -> null. */
const optionalText = (maxLength) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .nullish()
    .transform((value) => value || null);

export const orderIdParams = z.object({ id: positiveId });

// Mot lan dang ky online = mot muc: dich vu le (khong goi_id) hoac mua goi (co goi_id).
export const createOrderBody = z.object({
  dichvu_id: positiveId,
  goi_id: positiveId.nullish().transform((value) => value ?? null),
  ghi_chu: optionalText(1000),
});

export const purchasePackageBody = z.object({
  goi_id: positiveId,
  ghi_chu: optionalText(1000),
});

export const cancelOrderBody = z.object({
  ly_do_huy: optionalText(500),
});

export const confirmPaymentBody = z.object({
  phuong_thuc: z.enum(PAYMENT_METHODS),
  ghi_chu: optionalText(1000),
});

const dateOnly = z.iso.date();

export const listMyOrdersQuery = z.object({
  trang_thai: z.enum(Object.values(ORDER_STATUS)).optional(),
  tu_ngay: dateOnly.optional(),
  den_ngay: dateOnly.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const listOrdersQuery = listMyOrdersQuery.extend({
  user_id: positiveId.optional(),
});
