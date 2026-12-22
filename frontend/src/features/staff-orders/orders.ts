import { ApiError } from '../../services/apiClient.ts';
import { isOrderId, ordersApi } from '../orders/orders.api.ts';
import type { OrderCustomer, OrderDetail, PaymentMethod, PaymentResult, SellablePackage } from '../orders/orders.api.ts';

export function canCreatePackageOrder(customer: OrderCustomer | null, selected: SellablePackage | null) {
  return isOrderId(customer?.id) && isOrderId(selected?.id);
}

export function canRecordPayment(order: OrderDetail) {
  return order.status === 'PENDING' && order.payment === null;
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
