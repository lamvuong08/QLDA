import { demoAccounts } from '../admin/data';
import { treatmentPackages } from '../packages/data';
import { prepareOrder, recordPayment } from './orders';
import type { CounterCustomer, CounterOrder } from './orders';

export const counterCustomers: CounterCustomer[] = [
  ...demoAccounts.filter(account => account.role === 'CUSTOMER').map(({ id, fullName, email, phone, active }) => ({ id, fullName, email, phone, active })),
  { id: 101, fullName: 'Trần Ngọc Mai', email: 'mai@example.test', phone: '0900000101', active: true },
  { id: 102, fullName: 'Phạm Minh Anh', email: 'minhanh@example.test', phone: '0900000102', active: true },
];

export function seedOrders() {
  const orders: CounterOrder[] = [];
  const seeds = [
    { customerId: 102, packageId: 'thu-thai', status: 'CANCELLED', date: '2026-12-09T03:00:00Z' },
    { customerId: 101, packageId: 'rang-ro', status: 'PAID', date: '2026-12-10T03:30:00Z' },
    { customerId: 1, packageId: 'an-nhien', status: 'PENDING', date: '2026-12-11T04:15:00Z' },
  ] as const;
  for (const seed of seeds) {
    const order = prepareOrder(orders, counterCustomers, treatmentPackages, seed.customerId, seed.packageId, seed.date);
    orders.push(seed.status === 'CANCELLED' ? { ...order, status: 'CANCELLED' } : order);
  }
  return recordPayment(orders, 'DG-0002', 'CASH', '2026-12-10T03:35:00Z').reverse();
}

function storageKey(staffId: number) {
  return `an-moc:counter-orders:v1:${staffId}`;
}

function isOrder(value: unknown): value is CounterOrder {
  if (!value || typeof value !== 'object') return false;
  const order = value as Partial<CounterOrder>;
  const item = order.package;
  const validOrder = typeof order.id === 'string' && /^DG-\d{4,}$/.test(order.id)
    && Number.isSafeInteger(order.customerId)
    && item && typeof item.id === 'string' && typeof item.name === 'string'
    && Number.isSafeInteger(item.sessions) && item.sessions > 0
    && Number.isSafeInteger(item.priceValue) && item.priceValue > 0
    && typeof order.createdAt === 'string' && Number.isFinite(Date.parse(order.createdAt));
  if (!validOrder) return false;
  if (order.status === 'PAID') return (order.payment?.method === 'CASH' || order.payment?.method === 'TRANSFER')
    && Number.isFinite(Date.parse(order.payment.recordedAt));
  return (order.status === 'PENDING' || order.status === 'CANCELLED') && order.payment === undefined;
}

// Persistent across native route navigation within this tab. Only fictional order references are stored.
export function readOrders(staffId: number): CounterOrder[] {
  const data = window.sessionStorage.getItem(storageKey(staffId));
  if (!data) return seedOrders();
  const orders: unknown = JSON.parse(data);
  if (!Array.isArray(orders) || !orders.every(isOrder)) throw new Error('Dữ liệu đơn hàng minh họa không hợp lệ.');
  return orders;
}

function saveOrders(staffId: number, orders: CounterOrder[]) {
  window.sessionStorage.setItem(storageKey(staffId), JSON.stringify(orders));
}

export function createCounterOrder(staffId: number, customerId: number | null, packageId: string) {
  const orders = readOrders(staffId);
  const order = prepareOrder(orders, counterCustomers, treatmentPackages, customerId, packageId, new Date().toISOString());
  saveOrders(staffId, [order, ...orders]);
  return order;
}

export function payCounterOrder(staffId: number, orderId: string, method: string) {
  const orders = readOrders(staffId);
  saveOrders(staffId, recordPayment(orders, orderId, method, new Date().toISOString()));
}
