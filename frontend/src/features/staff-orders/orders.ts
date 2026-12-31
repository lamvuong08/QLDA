import { ApiError } from '../../services/apiClient.ts';
import { isOrderId, ordersApi } from '../orders/orders.api.ts';
import type { OrderCustomer, OrderDetail, PaymentMethod, PaymentResult, SellablePackage } from '../orders/orders.api.ts';

export function canCreatePackageOrder(customer: OrderCustomer | null, selected: SellablePackage | null) {
  return isOrderId(customer?.id) && isOrderId(selected?.id);
}

export function canRecordPayment(order: OrderDetail) {
  return order.status === 'PENDING' && order.payment === null;
}

/**
 * Counter roles (STAFF and ADMIN) can cancel an order only when:
 * - not in read-only mode
 * - order is PENDING with no recorded payment
 * - every line item is a treatment package (`packageId !== null`)
 * - every line item has 0 used sessions and 0 booked sessions
 */
export function canCancelPackageOrder(
  order: OrderDetail,
  options: { readOnly?: boolean; role?: string } = {},
) {
  if (options.readOnly) return false;
  if (options.role !== undefined && options.role !== 'STAFF' && options.role !== 'ADMIN') return false;
  if (order.status !== 'PENDING' || order.payment !== null || order.items.length === 0) return false;
  return order.items.every(item =>
    item.packageId !== null
    && item.progress !== null
    && item.progress.usedSessions === 0
    && item.progress.bookedSessions === 0,
  );
}

export function cancelOrderErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code.startsWith('CSRF_')) return 'Phiên làm việc đã thay đổi. Vui lòng tải lại trang rồi thử lại.';
    if (error.code === 'TIMEOUT') return 'Máy chủ phản hồi quá lâu. Vui lòng tải lại đơn hàng để kiểm tra kết quả trước khi thử lại.';
    if (error.code === 'NETWORK_ERROR') return 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và tải lại đơn hàng trước khi thử lại.';
    if (error.status === 400) return 'Lý do hủy đơn không hợp lệ (cần từ 1 đến 500 ký tự).';
    if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (error.status === 403) return 'Bạn không có quyền hủy đơn hàng này.';
    if (error.status === 404) return 'Không tìm thấy đơn gói hợp lệ để hủy.';
    if (error.status === 409) return 'Không thể hủy do đơn đã thanh toán, đã có buổi liệu trình hoặc trạng thái đã thay đổi.';
    if (error.status === 429) return 'Có quá nhiều yêu cầu. Vui lòng thử lại sau.';
  }
  return 'Chưa thể hủy đơn hàng lúc này. Vui lòng thử lại sau.';
}

type PaymentAttempt =
  | { kind: 'ignored' }
  | { kind: 'paid'; order: PaymentResult }
  | { kind: 'checked'; order: OrderDetail }
  | { kind: 'rejected' | 'unverified'; error: unknown };

export function createCounterPayment(api: Pick<typeof ordersApi, 'confirmPayment' | 'detail'> = ordersApi) {
  let busy = false;
  let needsCheck = false;
  let settled = false;

  async function readAfterAttempt(id: number): Promise<PaymentAttempt> {
    try {
      const order = await api.detail(id);
      needsCheck = false;
      settled = !canRecordPayment(order);
      return { kind: 'checked', order };
    } catch (error) {
      return { kind: 'unverified', error };
    }
  }

  return {
    async submit(order: OrderDetail, method: PaymentMethod): Promise<PaymentAttempt> {
      if (busy || needsCheck || settled || !canRecordPayment(order)) return { kind: 'ignored' };
      busy = true;
      try {
        const result = await api.confirmPayment(order.id, method);
        settled = true;
        return { kind: 'paid', order: result };
      } catch (error) {
        if (error instanceof ApiError && error.status !== 0 && error.status < 500
          && error.status !== 409 && error.status !== 404 && error.code !== 'INVALID_RESPONSE') {
          return { kind: 'rejected', error };
        }
        needsCheck = true;
        return await readAfterAttempt(order.id);
      } finally {
        busy = false;
      }
    },
    async check(id: number): Promise<PaymentAttempt> {
      if (busy || !needsCheck) return { kind: 'ignored' };
      busy = true;
      try {
        return await readAfterAttempt(id);
      } finally {
        busy = false;
      }
    },
  };
}
