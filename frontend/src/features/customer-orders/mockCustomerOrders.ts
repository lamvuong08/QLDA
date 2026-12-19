import { treatmentPackages } from '../packages/data';
import { counterCustomers, seedOrders } from '../staff-orders/mockOrders';
import { prepareOrder, recordPayment } from '../staff-orders/orders';
import { customerCounterOrders } from './model';
import type { CustomerOrder, TreatmentTracking } from './model';

const serviceNames: Record<string, string> = {
  'an-nhien': 'Massage thư giãn', 'rang-ro': 'Chăm sóc da cơ bản', 'thu-thai': 'Gội đầu dưỡng sinh',
};

const initialOrders = seedOrders();
const pendingOrder = prepareOrder(initialOrders, counterCustomers, treatmentPackages, 101, 'thu-thai', '2026-12-11T06:00:00Z');
const exhaustedOrder = prepareOrder([...initialOrders, pendingOrder], counterCustomers, treatmentPackages, 1, 'thu-thai', '2026-12-12T06:00:00Z');
const awaitingActivationOrder = prepareOrder([...initialOrders, pendingOrder, exhaustedOrder], counterCustomers, treatmentPackages, 102, 'an-nhien', '2026-12-13T06:00:00Z');
const paidOrders = recordPayment([...initialOrders, pendingOrder, exhaustedOrder, awaitingActivationOrder], exhaustedOrder.id, 'CASH', '2026-12-12T06:05:00Z');
const demoOrders = recordPayment(paidOrders, awaitingActivationOrder.id, 'TRANSFER', '2026-12-13T06:05:00Z');
const trackingByOrder: Record<string, TreatmentTracking> = {
  'DG-0002': { activatedAt: '2026-12-10T03:35:00Z', expiresAt: null, usedSessions: 2 },
  [exhaustedOrder.id]: { activatedAt: '2026-12-12T06:05:00Z', expiresAt: null, usedSessions: exhaustedOrder.package.sessions },
};

// Match the explicitly fictional customer email, never a numeric account ID that may collide with a fixture.
export function readCustomerOrders(email: string): CustomerOrder[] {
  const owner = counterCustomers.find(customer => customer.active && customer.email.toLowerCase() === email.trim().toLowerCase());
  if (!owner) return [];

  return customerCounterOrders(demoOrders, owner.id)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map(order => {
      const catalogPackage = treatmentPackages.find(item => item.id === order.package.id);
      const name = serviceNames[order.package.id];
      return {
        id: order.id, status: order.status, packageName: order.package.name, quantity: 1,
        totalSessions: order.package.sessions, totalPrice: order.package.priceValue,
        minutesPerSession: catalogPackage?.minutesPerSession ?? null,
        linkedService: name && catalogPackage ? { name, category: catalogPackage.categoryName } : null,
        tracking: trackingByOrder[order.id] ?? null,
      };
    });
}
