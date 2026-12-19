import type { CounterOrder } from '../staff-orders/orders.ts';

export type TreatmentTracking = {
  activatedAt: string;
  expiresAt: string | null;
  usedSessions: number;
};

export type CustomerOrder = {
  id: string;
  status: CounterOrder['status'];
  packageName: string;
  quantity: number;
  totalSessions: number;
  totalPrice: number;
  minutesPerSession: number | null;
  linkedService: { name: string; category: string } | null;
  tracking: TreatmentTracking | null;
};

function validCount(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

export function treatmentProgress(totalSessions: number, usedSessions: number) {
  const total = validCount(totalSessions);
  const used = Math.min(total, validCount(usedSessions));
  return { total, used, remaining: total - used };
}

export function treatmentState(order: CustomerOrder, now = Date.now()) {
  const { tracking } = order;
  const activation = Date.parse(tracking?.activatedAt ?? '');
  if (order.status !== 'PAID' || !tracking || !Number.isFinite(activation) || activation > now) return 'inactive';
  if (tracking.expiresAt !== null) {
    const expiry = Date.parse(tracking.expiresAt);
    if (!Number.isFinite(expiry) || expiry <= now) return 'expired';
  }
  return treatmentProgress(order.totalSessions, tracking.usedSessions).remaining ? 'active' : 'exhausted';
}

export function linkedBookingHref(
  linkedService: CustomerOrder['linkedService'],
  services: readonly { id: string; title: string; categoryLabel: string }[],
) {
  if (!linkedService) return null;
  const normalize = (value: string) => value.trim().normalize('NFC').toLocaleLowerCase('vi');
  const matches = services.filter(service => normalize(service.title) === normalize(linkedService.name)
    && normalize(service.categoryLabel) === normalize(linkedService.category)
    && /^[1-9]\d{0,9}$/.test(service.id));
  return matches.length === 1 ? `/dat-lich?${new URLSearchParams({ service: matches[0].id })}` : null;
}

export function customerCounterOrders(orders: readonly CounterOrder[], customerId: number) {
  return orders.filter(order => order.customerId === customerId);
}
