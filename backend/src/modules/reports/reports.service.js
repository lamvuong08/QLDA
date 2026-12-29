import { addDays, weeksBetween } from './reports.period.js';

export const TOP_SERVICES_LIMIT = 10;

// Money stays exact: DECIMAL strings are summed as integer cents, never as floats.
const toCents = value => {
  const [whole, fraction = ''] = String(value).split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2));
};
const toDecimal = cents => `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
const count = (rows, matches = () => true) => rows.filter(matches).reduce((sum, row) => sum + Number(row.total), 0);
const sold = isPackage => row => Boolean(Number(row.isPackage)) === isPackage;

function summarize(data, from, to) {
  const inRange = row => row.day >= from && row.day <= to;
  const appointments = data.appointments.filter(inRange);
  const paid = data.paidOrders.filter(inRange), unpaid = data.unpaidOrders.filter(inRange);
  const status = (...names) => count(appointments, row => names.includes(row.status));
  const revenue = isPackage => paid.filter(sold(isPackage)).reduce((sum, row) => sum + toCents(row.amount), 0n);
  const service = revenue(false), packages = revenue(true);
  return {
    appointments: {
      total: count(appointments),
      completed: status('COMPLETED'),
      cancelled: status('CANCELLED'),
      noShow: status('NO_SHOW'),
      open: status('BOOKED', 'CHECKED_IN', 'IN_SERVICE'),
    },
    orders: {
      total: count(paid) + count(unpaid),
      paid: count(paid),
      cancelled: count(unpaid, row => row.status === 'CANCELLED'),
      package: { total: count(paid, sold(true)) + count(unpaid, sold(true)), paid: count(paid, sold(true)) },
    },
    revenue: { total: toDecimal(service + packages), service: toDecimal(service), package: toDecimal(packages) },
  };
}

/** The page lists items by name, so equal names (e.g. a package named like its service) get a suffix. */
function presentTopServices(rows) {
  const seen = new Map();
  for (const { name } of rows) seen.set(name, (seen.get(name) ?? 0) + 1);
  return rows.map(row => ({
    name: seen.get(row.name) === 1 ? row.name : `${row.name} (${row.packageId ? `gói #${row.packageId}` : `dịch vụ #${row.serviceId}`})`,
    usageCount: Number(row.usageCount),
    orderCount: Number(row.orderCount),
    revenue: toDecimal(toCents(row.revenue)),
  }));
}

export function createReportsService(repository) {
  return {
    /** Totals and weeks come from the same daily rows, so the weeks always add up to the totals. */
    async summary({ from, to }) {
      const data = await repository.read(from, addDays(to, 1), { topLimit: TOP_SERVICES_LIMIT });
      return {
        from, to,
        totals: summarize(data, from, to),
        weeks: weeksBetween(from, to).map(week => ({ ...week, ...summarize(data, week.from, week.to) })),
        topServices: presentTopServices(data.topServices),
      };
    },
  };
}
