import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';

export const orderStatusLabels = {
  PENDING: 'Chờ thanh toán', CONFIRMED: 'Đã thanh toán', CANCELLED: 'Đã hủy',
};
export const paymentMethodLabels = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản tại quầy' };
export const emailResultLabels = {
  SENT: 'Đã gửi email xác nhận.',
  FAILED: 'Đã ghi nhận thanh toán. Chưa gửi được email xác nhận.',
  DISABLED: 'Chức năng gửi email xác nhận chưa được bật.',
  NOT_APPLICABLE: 'Đơn này không áp dụng gửi email xác nhận mua gói.',
};

export type OrderStatus = keyof typeof orderStatusLabels;
export type PaymentMethod = keyof typeof paymentMethodLabels;
export type EmailResult = keyof typeof emailResultLabels;
export type OrderCustomer = { id: number; name: string; email: string; phone: string | null };
export type OrderProgress = { usedSessions: number; bookedSessions: number; remainingSessions: number };
export type OrderItem = {
  id: number; packageId: number | null; serviceId: number; name: string; unitPrice: string;
  totalSessions: number; minutes: number; activatedAt: string | null; expiresAt: string | null;
  serviceName: string | null; progress: OrderProgress | null;
};
type Payment = { method: PaymentMethod; paidAt: string };
export type Order = {
  id: number; code: string; status: OrderStatus; total: string; createdAt: string;
  customer: OrderCustomer;
  items: OrderItem[];
};
export type OrderDetail = Order & { payment: Payment | null; cancellationReason?: string | null };
export type PaymentResult = OrderDetail & { emailResult: EmailResult };
export type OrderPage = { items: Order[]; page: number; limit: number; total: number };
export type OrderQuery = { page: number; limit?: number; status?: OrderStatus; from?: string; to?: string; search?: string; customerId?: number };
export type SellablePackage = { id: number; name: string; category: string; price: string; sessions: number; minutes: number; validityDays: number };

const invalid = () => new ApiError(200, 'INVALID_RESPONSE');
const maxId = 2147483647;
export function isOrderId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= maxId;
}
export function orderIdFromPath(value: string) {
  const id = Number(value);
  if (!/^\d+$/.test(value) || !isOrderId(id)) throw new ApiError(404, 'NOT_FOUND');
  return id;
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
}
function positiveId(value: unknown) {
  if (!isOrderId(value)) throw invalid();
  return value;
}
function text(value: unknown) {
  if (typeof value !== 'string') throw invalid();
  return value;
}
function money(value: unknown) {
  const amount = text(value);
  if (!/^\d{1,13}(?:\.\d{1,2})?$/.test(amount)) throw invalid();
  return amount;
}
function dateTime(value: unknown) {
  const local = text(value);
  const timestamp = local.replace(' ', 'T') + '+07:00';
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(local) || !Number.isFinite(Date.parse(timestamp))) throw invalid();
  return timestamp;
}
function enumValue<T extends string>(value: unknown, labels: Record<T, string>): T {
  if (typeof value !== 'string' || !Object.hasOwn(labels, value)) throw invalid();
  return value as T;
}
function toOrderItem(value: unknown): OrderItem {
  const row = record(value);
  const usedSessions = row.so_buoi_da_dung === undefined ? null : totalCount(row.so_buoi_da_dung);
  const bookedSessions = row.so_buoi_da_dat === undefined ? null : totalCount(row.so_buoi_da_dat);
  const remainingSessions = row.so_buoi_con_lai === undefined ? null : totalCount(row.so_buoi_con_lai);
  return {
    id: positiveId(row.ctdh_id), packageId: row.goi_id === null ? null : positiveId(row.goi_id),
    serviceId: positiveId(row.dichvu_id), name: text(row.ten_hang_muc), unitPrice: money(row.don_gia),
    totalSessions: positiveId(row.tong_so_buoi), minutes: positiveId(row.thoi_luong),
    activatedAt: row.ngay_kich_hoat === null ? null : dateTime(row.ngay_kich_hoat),
    expiresAt: row.ngay_het_han === null ? null : dateTime(row.ngay_het_han),
    serviceName: row.ten_dich_vu === undefined ? null : text(row.ten_dich_vu),
    progress: usedSessions === null || bookedSessions === null || remainingSessions === null
      ? null : { usedSessions, bookedSessions, remainingSessions },
  };
}
function toOrderCustomer(value: unknown): OrderCustomer {
  const row = record(value);
  return { id: positiveId(row.user_id), name: text(row.ho_ten), email: text(row.email), phone: row.sdt === null ? null : text(row.sdt) };
}
function toOrder(value: unknown): Order {
  const row = record(value);
  if (!Array.isArray(row.chi_tiet)) throw invalid();
  return {
    id: positiveId(row.donhang_id), code: text(row.ma_don_hang), total: money(row.tong_tien),
    status: enumValue(row.trang_thai, orderStatusLabels), createdAt: dateTime(row.ngay_tao),
    customer: toOrderCustomer(row.khach_hang),
    items: row.chi_tiet.map(toOrderItem),
  };
}
function toOrderDetail(value: unknown): OrderDetail {
  const row = record(value);
  const payment = row.thanh_toan === null ? null : record(row.thanh_toan);
  return {
    ...toOrder(row),
    payment: payment && { method: enumValue(payment.phuong_thuc, paymentMethodLabels), paidAt: dateTime(payment.ngay_thanh_toan) },
    ...(row.ly_do_huy !== undefined ? { cancellationReason: row.ly_do_huy === null ? null : text(row.ly_do_huy) } : {}),
  };
}
function toSellablePackage(value: unknown): SellablePackage {
  const row = record(value);
  return {
    id: positiveId(row.goi_id), name: text(row.ten_goi), category: text(row.ten_danh_muc), price: money(row.don_gia),
    sessions: positiveId(row.so_buoi), minutes: positiveId(row.thoi_luong), validityDays: positiveId(row.thoi_han_ngay),
  };
}
function totalCount(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw invalid();
  return value;
}

export function normalizeOrderSearch(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

export function createOrdersApi(request: ApiRequest = apiRequest) {
  async function list(scope: 'staff' | 'customer', query: OrderQuery, signal?: AbortSignal): Promise<OrderPage> {
    const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit ?? 10) });
    if (query.status) params.set('trang_thai', query.status);
    if (query.from) params.set('tu_ngay', query.from);
    if (query.to) params.set('den_ngay', query.to);
    if (scope === 'staff') {
      const search = normalizeOrderSearch(query.search ?? '');
      if (search) params.set('search', search);
      if (query.customerId !== undefined) params.set('user_id', String(query.customerId));
    }
    const { body } = await request<unknown>(`/orders${scope === 'customer' ? '/my' : ''}?${params}`, { signal });
    const data = record(body.data);
    if (!Array.isArray(data.items) || data.page !== query.page || data.limit !== (query.limit ?? 10)) throw invalid();
    return { items: data.items.map(toOrder), page: data.page, limit: positiveId(data.limit), total: totalCount(data.total) };
  }
  return {
    list,
    async searchCustomers(search: string, signal?: AbortSignal) {
      const params = new URLSearchParams({ limit: '20' });
      const term = search.trim();
      if (term) params.set('search', term);
      const { body } = await request<unknown>(`/orders/customers?${params}`, { signal });
      if (!Array.isArray(body.data)) throw invalid();
      return body.data.map(toOrderCustomer);
    },
    async purchasedPackages(isActive: () => boolean) {
      const packages = new Map<number, { orderId: number; item: OrderItem }>();
      for (let page = 1; isActive(); page++) {
        const result = await list('customer', { page, limit: 50, status: 'CONFIRMED' });
        for (const order of result.items) {
          for (const item of order.items) {
            if (order.status === 'CONFIRMED' && item.packageId !== null) packages.set(item.id, { item, orderId: order.id });
          }
        }
        if (!result.items.length || page * result.limit >= result.total) break;
      }
      return [...packages.values()];
    },
    async detail(id: number) {
      if (!isOrderId(id)) throw new ApiError(404, 'NOT_FOUND');
      const { body } = await request<unknown>(`/orders/${id}`);
      const order = toOrderDetail(body.data);
      if (order.id !== id) throw invalid();
      return order;
    },
    async sellablePackages(page: number) {
      const { body } = await request<unknown>(`/packages?page=${page}&limit=12`);
      const pagination = record(record(body).pagination);
      if (!Array.isArray(body.data) || pagination.page !== page || pagination.limit !== 12) throw invalid();
      return { items: body.data.map(toSellablePackage), page, limit: 12, total: totalCount(pagination.total) };
    },
    async createPackage(customerId: number, packageId: number) {
      if (!isOrderId(customerId) || !isOrderId(packageId)) throw new ApiError(400, 'VALIDATION_ERROR');
      const { status, body } = await request<unknown>('/orders/packages', {
        method: 'POST', body: { customer_id: customerId, goi_id: packageId },
      });
      const order = toOrderDetail(body.data);
      if (status !== 201 || order.customer.id !== customerId || !order.items.some(item => item.packageId === packageId)) throw invalid();
      return order;
    },
    async confirmPayment(id: number, method: PaymentMethod) {
      if (!isOrderId(id) || !Object.hasOwn(paymentMethodLabels, method)) throw new ApiError(400, 'VALIDATION_ERROR');
      const { body } = await request<unknown>(`/orders/${id}/confirm-payment`, {
        method: 'POST', body: { phuong_thuc: method },
      });
      const order = toOrderDetail(body.data);
      const emailResult = enumValue(record(body.data).email_xac_nhan, emailResultLabels);
      if (order.id !== id || order.status !== 'CONFIRMED' || order.payment?.method !== method) throw invalid();
      return { ...order, emailResult };
    },
    async cancel(id: number, reason: string) {
      const trimmed = typeof reason === 'string' ? reason.trim() : '';
      if (!isOrderId(id) || trimmed.length < 1 || trimmed.length > 500) throw new ApiError(400, 'VALIDATION_ERROR');
      const { body } = await request<unknown>(`/orders/${id}/cancel`, {
        method: 'POST', body: { ly_do_huy: trimmed },
      });
      const order = toOrderDetail(body.data);
      if (order.id !== id || order.status !== 'CANCELLED') throw invalid();
      return order;
    },
  };
}

export const ordersApi = createOrdersApi();
