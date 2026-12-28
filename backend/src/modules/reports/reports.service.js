import { addDays, weeksBetween } from './reports.period.js';

// Money stays exact: DECIMAL strings are summed as integer cents, never as floats.
const toCents = value => {
  const [whole, fraction = ''] = String(value).split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2));
};
const toDecimal = cents => `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;

function summarize({ appointments, orders, revenue }, from, to) {
  const inRange = row => row.day >= from && row.day <= to;
  const count = (list, ...statuses) => list
    .filter(row => inRange(row) && (!statuses.length || statuses.includes(row.status)))
    .reduce((sum, row) => sum + Number(row.total), 0);
  const paid = revenue.filter(inRange);
  return {
    appointments: {
      total: count(appointments),
      completed: count(appointments, 'COMPLETED'),
      cancelled: count(appointments, 'CANCELLED'),
      noShow: count(appointments, 'NO_SHOW'),
      open: count(appointments, 'BOOKED', 'CHECKED_IN', 'IN_SERVICE'),
    },
    packageOrders: {
      total: count(orders),
      confirmed: count(orders, 'CONFIRMED'),
      pending: count(orders, 'PENDING'),
      cancelled: count(orders, 'CANCELLED'),
    },
    packageRevenue: {
      amount: toDecimal(paid.reduce((sum, row) => sum + toCents(row.amount), 0n)),
      payments: paid.reduce((sum, row) => sum + Number(row.payments), 0),
    },
  };
}

export function createReportsService(repository) {
  return {
    /** Totals and weeks come from the same daily rows, so the weeks always add up to the totals. */
    async summary({ from, to }) {
      const before = addDays(to, 1);
      const [appointments, orders, revenue] = await Promise.all([
        repository.appointmentsByDay(from, before),
        repository.packageOrdersByDay(from, before),
        repository.packageRevenueByDay(from, before),
      ]);
      const data = { appointments, orders, revenue };
      return {
        from, to,
        totals: summarize(data, from, to),
        weeks: weeksBetween(from, to).map(week => ({ ...week, ...summarize(data, week.from, week.to) })),
      };
    },
  };
}
