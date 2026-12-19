import type { TreatmentPackage } from '../packages/data.ts';

export type CounterCustomer = { id: number; fullName: string; email: string; phone: string; active: boolean };
export type OrderPackage = Pick<TreatmentPackage, 'id' | 'name' | 'sessions' | 'priceValue'>;
export type PaymentMethod = 'CASH' | 'TRANSFER';
type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED';

export type CounterOrder = {
  id: string;
  customerId: number;
  package: OrderPackage;
  createdAt: string;
} & (
  | { status: 'PENDING' | 'CANCELLED'; payment?: never }
  | { status: 'PAID'; payment: { method: PaymentMethod; recordedAt: string } }
);

export const orderStatusLabels: Record<OrderStatus, string> = { PENDING: 'Chờ thanh toán', PAID: 'Đã thanh toán', CANCELLED: 'Đã hủy' };
export const paymentMethodLabels: Record<PaymentMethod, string> = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản tại quầy' };

function searchText(value: string) {
  return value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim();
}

export function findCustomers(customers: readonly CounterCustomer[], query: string) {
  const needle = searchText(query);
  return customers.filter(customer => customer.active && [customer.fullName, customer.email, customer.phone]
    .some(value => searchText(value).includes(needle)));
}

export function filterOrders(orders: readonly CounterOrder[], customers: readonly CounterCustomer[], query: string, status: OrderStatus | 'ALL') {
  const needle = searchText(query);
  return orders.filter(order => {
    const customer = customers.find(item => item.id === order.customerId);
    return (status === 'ALL' || status === order.status)
      && (searchText(order.id).includes(needle) || searchText(customer?.fullName ?? '').includes(needle));
  });
}

export function prepareOrder(
  orders: readonly CounterOrder[], customers: readonly CounterCustomer[], packages: readonly OrderPackage[],
  customerId: number | null, packageId: string, now: string,
): CounterOrder & { status: 'PENDING' } {
  if (!customers.some(customer => customer.id === customerId && customer.active) || customerId === null) {
    throw new Error('Vui lòng chọn khách hàng có thể lập đơn.');
  }
  const selected = packages.find(item => item.id === packageId);
  if (!selected) throw new Error('Vui lòng chọn gói liệu trình.');
  const last = orders.reduce((max, order) => Math.max(max, Number(order.id.slice(3))), 0);
  return {
    id: `DG-${String(last + 1).padStart(4, '0')}`,
    customerId,
    package: { id: selected.id, name: selected.name, sessions: selected.sessions, priceValue: selected.priceValue },
    createdAt: now, status: 'PENDING',
  };
}

export function recordPayment(orders: readonly CounterOrder[], orderId: string, method: string, now: string): CounterOrder[] {
  const order = orders.find(item => item.id === orderId);
  if (!order) throw new Error('Không tìm thấy đơn hàng.');
  if (order.status !== 'PENDING') throw new Error('Chỉ có thể ghi nhận thanh toán cho đơn đang chờ.');
  if (method !== 'CASH' && method !== 'TRANSFER') throw new Error('Vui lòng chọn phương thức thanh toán.');
  const paid: CounterOrder = { ...order, status: 'PAID', payment: { method, recordedAt: now } };
  return orders.map(item => item.id === orderId ? paid : item);
}
