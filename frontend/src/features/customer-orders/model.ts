import type { OrderItem, OrderStatus } from '../orders/orders.api.ts';

export type TreatmentProgress = { usedSessions: number; remainingSessions: number };

export function treatmentState(item: OrderItem, orderStatus: OrderStatus, now = Date.now()) {
  if (orderStatus !== 'CONFIRMED' || !item.activatedAt || Date.parse(item.activatedAt) > now) return 'inactive';
  if (item.expiresAt && Date.parse(item.expiresAt) <= now) return 'expired';
  return 'active';
}
