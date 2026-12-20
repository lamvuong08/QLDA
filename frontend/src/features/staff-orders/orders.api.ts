import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import type { CounterCustomer, CounterOrder, EmailStatus, OrderStatus, PaymentMethod } from './orders.ts';

/**
 * QLDA-52: Frontend adapter for the order API — counter (STAFF/ADMIN) and customer views.
 * Contract: docs/03-design/api/orders.openapi.yaml. Cookie + CSRF come from apiClient.
 */
const record = (value: unknown) => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const invalid = (status = 200) => new ApiError(status, 'INVALID_RESPONSE');
const positiveInt = (value: unknown) => Number.isSafeInteger(value) && Number(value) > 0;
const count = (value: unknown) => (Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : null);
const money = (value: unknown) => {
  if (typeof value !== 'string' || !/^\d{1,13}(?:\.\d{1,2})?$/.test(value)) return null;
  return Number(value);
};
/** MySQL DATETIME in Vietnam time ('YYYY-MM-DD HH:mm:ss') -> ISO 8601 with +07:00. */
export function apiDateTime(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})$/.exec(value);
  return match ? `${match[1]}T${match[2]}+07:00` : null;
}
const statusFromApi: Record<string, OrderStatus> = { PENDING: 'PENDING', CONFIRMED: 'PAID', CANCELLED: 'CANCELLED' };
const statusToApi: Record<OrderStatus, string> = { PENDING: 'PENDING', PAID: 'CONFIRMED', CANCELLED: 'CANCELLED' };
const emailStatuses = ['SENT', 'FAILED', 'DISABLED', 'NOT_APPLICABLE'];

export function parseCustomer(value: unknown): CounterCustomer {
  const row = record(value);
  if (!row || !positiveInt(row.user_id) || typeof row.ho_ten !== 'string' || typeof row.email !== 'string' || (typeof row.sdt !== 'string' && row.sdt !== null)) throw invalid();
  return { id: Number(row.user_id), fullName: row.ho_ten, email: row.email, phone: row.sdt ?? '' };
}

/** Allowlist mapping of one order (donhang + its single ct_donhang line + optional payment). */
export function parseOrder(value: unknown): CounterOrder {
  const row = record(value);
  const line = Array.isArray(row?.chi_tiet) ? record(row.chi_tiet[0]) : null;
  const status = typeof row?.trang_thai === 'string' ? statusFromApi[row.trang_thai] : undefined;
  const createdAt = apiDateTime(row?.ngay_tao);
  const total = money(row?.tong_tien), price = money(line?.don_gia);
  const used = count(line?.so_buoi_da_dung), booked = count(line?.so_buoi_da_dat), remaining = count(line?.so_buoi_con_lai);
  if (!row || !positiveInt(row.donhang_id) || typeof row.ma_don_hang !== 'string' || !status || !createdAt || total === null || !line
    || typeof line.ten_hang_muc !== 'string' || !positiveInt(line.tong_so_buoi) || price === null || !positiveInt(line.thoi_luong)
    || !positiveInt(line.dichvu_id) || typeof line.ten_dich_vu !== 'string' || used === null || booked === null || remaining === null) throw invalid();
  const pay = record(row.thanh_toan);
  let payment: CounterOrder['payment'] = null;
  if (pay) {
    const recordedAt = apiDateTime(pay.ngay_thanh_toan);
    if ((pay.phuong_thuc !== 'CASH' && pay.phuong_thuc !== 'TRANSFER') || !recordedAt || typeof pay.ma_thanh_toan !== 'string') throw invalid();
    payment = { method: pay.phuong_thuc, recordedAt, code: pay.ma_thanh_toan };
  }
  const customer = parseCustomer(row.khach_hang);
  return {
    id: String(row.donhang_id), code: row.ma_don_hang, customer, totalValue: total, createdAt, status, payment,
    item: {
      name: line.ten_hang_muc, isPackage: line.goi_id !== null && line.goi_id !== undefined, sessions: Number(line.tong_so_buoi), priceValue: price,
      minutesPerSession: Number(line.thoi_luong), serviceId: String(line.dichvu_id), serviceName: line.ten_dich_vu,
      usedSessions: used, bookedSessions: booked, remainingSessions: remaining,
      activatedAt: apiDateTime(line.ngay_kich_hoat), expiresAt: apiDateTime(line.ngay_het_han),
    },
    ...(typeof row.email_xac_nhan === 'string' && emailStatuses.includes(row.email_xac_nhan) ? { emailStatus: row.email_xac_nhan as EmailStatus } : {}),
  };
}

export type OrderPage = { orders: CounterOrder[]; page: number; total: number; totalPages: number };
function parsePage(value: unknown, status: number): OrderPage {
  const data = record(value);
  if (!data || !Array.isArray(data.items) || !positiveInt(data.page) || !positiveInt(data.limit) || count(data.total) === null) throw invalid(status);
  const total = Number(data.total);
  return { orders: data.items.map(parseOrder), page: Number(data.page), total, totalPages: Math.ceil(total / Number(data.limit)) };
}

export const counterPageSize = 20;
export function counterOrdersPath({ search = '', status = 'ALL', page = 1 }: { search?: string; status?: OrderStatus | 'ALL'; page?: number }) {
  const params = new URLSearchParams();
  const term = search.trim().replace(/\s+/g, ' ').slice(0, 100);
  if (term) params.set('search', term);
  if (status !== 'ALL') params.set('trang_thai', statusToApi[status]);
  params.set('page', String(Math.max(1, Math.trunc(page) || 1)));
  params.set('limit', String(counterPageSize));
  return `/orders?${params}`;
}

/** STAFF/ADMIN: every order, newest first. */
export async function listCounterOrders(query: { search?: string; status?: OrderStatus | 'ALL'; page?: number }, request: ApiRequest = apiRequest) {
  const result = await request<unknown>(counterOrdersPath(query));
  return parsePage(result.body.data, result.status);
}

/** CUSTOMER: own orders, newest first (the API caps a page at 50). */
export async function listMyOrders(request: ApiRequest = apiRequest) {
  const result = await request<unknown>('/orders/my?limit=50');
  return parsePage(result.body.data, result.status);
}

/** Any role: the API returns 404 for another customer's order. */
export async function getOrder(id: string, request: ApiRequest = apiRequest) {
  if (!/^[1-9]\d{0,9}$/.test(id)) throw new ApiError(404, 'NOT_FOUND');
  return parseOrder((await request<unknown>(`/orders/${id}`)).body.data);
}

export async function searchCustomers(search: string, request: ApiRequest = apiRequest) {
  const term = search.trim().slice(0, 100);
  const result = await request<unknown>(`/orders/customers?${new URLSearchParams(term ? { search: term } : {})}`);
  if (!Array.isArray(result.body.data)) throw invalid(result.status);
  return result.body.data.map(parseCustomer);
}

export type SellablePackage = { id: string; name: string; sessions: number; priceValue: number; serviceName: string; categoryName: string };
/** Packages currently on sale (public catalog, QLDA-29); hidden packages/services are never returned. */
export async function listSellablePackages(request: ApiRequest = apiRequest): Promise<SellablePackage[]> {
  const result = await request<unknown>('/packages?limit=100&sort_by=name&sort_order=asc');
  if (!Array.isArray(result.body.data)) throw invalid(result.status);
  return result.body.data.map(value => {
    const row = record(value);
    const price = money(row?.don_gia);
    if (!row || !positiveInt(row.goi_id) || typeof row.ten_goi !== 'string' || !positiveInt(row.so_buoi) || price === null
      || typeof row.ten_dich_vu !== 'string' || typeof row.ten_danh_muc !== 'string') throw invalid(result.status);
    return { id: String(row.goi_id), name: row.ten_goi, sessions: Number(row.so_buoi), priceValue: price, serviceName: row.ten_dich_vu, categoryName: row.ten_danh_muc };
  });
}

export async function createPackageOrder(customerId: number, packageId: string, request: ApiRequest = apiRequest) {
  const result = await request<unknown>('/orders/packages', { method: 'POST', body: { customer_id: customerId, goi_id: Number(packageId) } });
  if (result.status !== 201) throw invalid(result.status);
  return parseOrder(result.body.data);
}

export async function confirmCounterPayment(orderId: string, method: PaymentMethod, request: ApiRequest = apiRequest) {
  return parseOrder((await request<unknown>(`/orders/${orderId}/confirm-payment`, { method: 'POST', body: { phuong_thuc: method } })).body.data);
}

const messages: Record<string, string> = {
  NOT_FOUND: 'Không tìm thấy đơn hàng, khách hàng hoặc gói đang bán.',
  CONFLICT: 'Đơn không còn ở trạng thái chờ thanh toán. Trang đã được cập nhật lại.',
  VALIDATION_ERROR: 'Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại.',
  TIMEOUT: 'Máy chủ phản hồi quá lâu. Hãy tải lại đơn để kiểm tra trước khi thử lại.',
  NETWORK_ERROR: 'Không kết nối được máy chủ. Vui lòng kiểm tra kết nối rồi thử lại.',
};

export function orderErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Đã có lỗi xảy ra. Vui lòng thử lại.';
  if (error.code.startsWith('CSRF_')) return 'Phiên làm việc đã thay đổi. Vui lòng tải lại trang rồi thử lại.';
  if (error.status === 403) return 'Tài khoản của bạn không có quyền thực hiện thao tác này.';
  return messages[error.code] ?? 'Đã có lỗi xảy ra. Vui lòng thử lại.';
}
