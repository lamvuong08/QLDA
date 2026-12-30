import { addDays } from '../admin-shifts/shifts.ts';
import { treatmentState } from '../customer-orders/model.ts';
import type { Order, OrderItem, OrderStatus } from '../orders/orders.api.ts';
import { sortByTime, spaTimestamp } from '../staff-appointments/model.ts';
import type { StaffAppointmentRecord } from '../staff-appointments/staffAppointments.api.ts';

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

/** 15 days before to 15 days after today (31 days inclusive — maximum allowed by GET /staff/appointments). */
export function linkedAppointmentRange(today: string) {
  return { from: addDays(today, -15), to: addDays(today, 15) };
}

export type PackageSessionActionState<T extends StaffAppointmentRecord = StaffAppointmentRecord> = {
  today: string;
  state: TreatmentState;
  remainingSessions: number | null;
  linkedVisits: T[];
  todayScheduledVisits: T[];
  inServiceVisits: T[];
  hasTodayScheduled: boolean;
  canStartDirectSession: boolean;
};

/**
 * Pure business rules for linked appointments and direct walk-in session actions on a package item.
 */
export function evaluatePackageSessionActions<T extends StaffAppointmentRecord>({
  orderStatus,
  item,
  appointments,
  linkedReady = true,
  nowMs = Date.now(),
}: {
  orderStatus: OrderStatus;
  item: OrderItem;
  appointments: readonly T[];
  linkedReady?: boolean;
  nowMs?: number;
}): PackageSessionActionState<T> {
  const today = spaTimestamp(nowMs).slice(0, 10);
  const state = packageTreatmentState(item, orderStatus, nowMs);
  const remainingSessions = item.progress ? item.progress.remainingSessions : null;
  const linkedVisits = sortByTime(appointments.filter(visit => visit.lineId === item.id));
  const todayScheduledVisits = linkedVisits.filter(
    visit => visit.date === today && (visit.status === 'BOOKED' || visit.status === 'CHECKED_IN'),
  );
  const inServiceVisits = linkedVisits.filter(visit => visit.status === 'IN_SERVICE');
  const hasTodayScheduled = todayScheduledVisits.length > 0;
  const eligiblePackage = isPackageItem(item) && state === 'active' && remainingSessions !== null && remainingSessions > 0;

  return {
    today,
    state,
    remainingSessions,
    linkedVisits,
    todayScheduledVisits,
    inServiceVisits,
    hasTodayScheduled,
    canStartDirectSession: linkedReady && eligiblePackage && !hasTodayScheduled && inServiceVisits.length === 0,
  };
}

/**
 * Creates a fresh UUID when opening the walk-in start confirmation dialog,
 * preserves the exact same UUID across retries of that request, and generates a new UUID for another session.
 */
export function createSessionIdempotencyTracker(generateUuid: () => string = () => crypto.randomUUID()) {
  let active: { lineId: number; key: string } | null = null;
  return {
    open(lineId: number): string {
      active = { lineId, key: generateUuid() };
      return active.key;
    },
    current(lineId: number): string {
      if (active && active.lineId === lineId) return active.key;
      active = { lineId, key: generateUuid() };
      return active.key;
    },
    peek(): { lineId: number; key: string } | null {
      return active ? { ...active } : null;
    },
    clear() {
      active = null;
    },
  };
}
