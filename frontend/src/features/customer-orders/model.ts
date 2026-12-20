import type { CounterOrder } from '../staff-orders/orders.ts';

export type TreatmentTracking = {
  activatedAt: string;
  expiresAt: string | null;
  /** COMPLETED appointments of this package. */
  usedSessions: number;
  /** Upcoming (booked, not yet completed) appointments of this package. */
  bookedSessions: number;
};

export type CustomerOrder = {
  id: string;
  code: string;
  status: CounterOrder['status'];
  isPackage: boolean;
  packageName: string;
  quantity: number;
  totalSessions: number;
  totalPrice: number;
  minutesPerSession: number | null;
  linkedService: { id: string; name: string } | null;
  tracking: TreatmentTracking | null;
};

/** QLDA-52: customer view of an order from the order API. */
export function toCustomerOrder(order: CounterOrder): CustomerOrder {
  const { item } = order;
  return {
    id: order.id, code: order.code, status: order.status, isPackage: item.isPackage, packageName: item.name, quantity: 1,
    totalSessions: item.sessions, totalPrice: order.totalValue, minutesPerSession: item.minutesPerSession,
    linkedService: { id: item.serviceId, name: item.serviceName },
    tracking: item.activatedAt ? { activatedAt: item.activatedAt, expiresAt: item.expiresAt, usedSessions: item.usedSessions, bookedSessions: item.bookedSessions } : null,
  };
}

function validCount(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

/** used = done; booked = upcoming appointments; remaining = sessions that can still be booked. */
export function treatmentProgress(totalSessions: number, usedSessions: number, bookedSessions = 0) {
  const total = validCount(totalSessions);
  const used = Math.min(total, validCount(usedSessions));
  const booked = Math.min(total - used, validCount(bookedSessions));
  return { total, used, booked, remaining: total - used - booked };
}

export function treatmentState(order: CustomerOrder, now = Date.now()) {
  const { tracking } = order;
  const activation = Date.parse(tracking?.activatedAt ?? '');
  if (order.status !== 'PAID' || !tracking || !Number.isFinite(activation) || activation > now) return 'inactive';
  if (tracking.expiresAt !== null) {
    const expiry = Date.parse(tracking.expiresAt);
    if (!Number.isFinite(expiry) || expiry <= now) return 'expired';
  }
  return treatmentProgress(order.totalSessions, tracking.usedSessions, tracking.bookedSessions).remaining ? 'active' : 'exhausted';
}

/** Booking link for the package's service, only when that service is still on sale (real numeric catalog ID). */
export function linkedBookingHref(linkedService: CustomerOrder['linkedService'], services: readonly { id: string }[]) {
  if (!linkedService || !/^[1-9]\d{0,9}$/.test(linkedService.id) || !services.some(service => service.id === linkedService.id)) return null;
  return `/dat-lich?${new URLSearchParams({ service: linkedService.id })}`;
}
