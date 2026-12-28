import { treatmentState } from '../customer-orders/model.ts';
import type { Order, OrderItem, OrderStatus } from '../orders/orders.api.ts';

export type TreatmentState = ReturnType<typeof treatmentState>;

export const treatmentStateLabels: Record<TreatmentState, string> = {
  active: 'Đã kích hoạt',
  inactive: 'Chưa kích hoạt',
  expired: 'Đã hết hạn',
  exhausted: 'Không còn buổi để đặt',
};

export const treatmentStateVariants: Record<TreatmentState, 'success' | 'warning' | 'error' | 'neutral'> = {
  active: 'success',
  inactive: 'warning',
  expired: 'error',
  exhausted: 'neutral',
};

export type SessionSummary =
  | { kind: 'missing'; itemId: number; name: string; total: number }
  | {
      kind: 'progress';
      itemId: number;
      name: string;
      used: number;
      booked: number;
      remaining: number;
      total: number;
      completed: boolean;
      shortLabel: string;
      subLabel: string;
      detailLabel: string;
      meterValue: number;
    };

export type StaffSessionEntry = {
  order: Order;
  item: OrderItem;
  state: TreatmentState;
  summary: SessionSummary;
};

export function isPackageItem(item: Pick<OrderItem, 'packageId'>) {
  return item.packageId !== null;
}

export function orderPackageItems(order: Pick<Order, 'items'>) {
  return order.items.filter(isPackageItem);
}

export function confirmedPackageItems(order: Pick<Order, 'status' | 'items'>) {
  return order.status === 'CONFIRMED' ? orderPackageItems(order) : [];
}

export function hasConfirmedPackage(order: Pick<Order, 'status' | 'items'>) {
  return confirmedPackageItems(order).length > 0;
}

export function summarizePackageSessions(item: Pick<OrderItem, 'id' | 'name' | 'totalSessions' | 'progress'>): SessionSummary {
  if (!item.progress) {
    return { kind: 'missing', itemId: item.id, name: item.name, total: item.totalSessions };
  }
  const { usedSessions, bookedSessions, remainingSessions } = item.progress;
  const completed = usedSessions >= item.totalSessions;
  const subLabel = completed
    ? 'Hoàn thành'
    : bookedSessions > 0
      ? `Còn ${remainingSessions} buổi · Đã đặt ${bookedSessions}`
      : `Còn ${remainingSessions} buổi`;

  return {
    kind: 'progress',
    itemId: item.id,
    name: item.name,
    used: usedSessions,
    booked: bookedSessions,
    remaining: remainingSessions,
    total: item.totalSessions,
    completed,
    shortLabel: `${usedSessions}/${item.totalSessions} buổi`,
    subLabel,
    detailLabel: `Đã dùng ${usedSessions} / ${item.totalSessions}`,
    meterValue: Math.min(Math.max(usedSessions, 0), item.totalSessions),
  };
}

/** Summaries shown in the "Tiến độ liệu trình" column of OrderList; empty means "Không áp dụng". */
export function orderListSessionSummaries(order: Pick<Order, 'status' | 'items'>): SessionSummary[] {
  return confirmedPackageItems(order).map(summarizePackageSessions);
}

export function packageTreatmentState(item: OrderItem, orderStatus: OrderStatus, now = Date.now()): TreatmentState {
  return treatmentState(item, orderStatus, now);
}

/** Extracts only confirmed package items from a server page of orders without altering pagination counts. */
export function extractStaffSessionEntries(orders: readonly Order[], now = Date.now()): StaffSessionEntry[] {
  const entries: StaffSessionEntry[] = [];
  for (const order of orders) {
    if (order.status !== 'CONFIRMED') continue;
    for (const item of order.items) {
      if (!isPackageItem(item)) continue;
      entries.push({
        order,
        item,
        state: treatmentState(item, order.status, now),
        summary: summarizePackageSessions(item),
      });
    }
  }
  return entries;
}
