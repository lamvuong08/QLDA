// QLDA-24: report periods, query validation and aggregation (no MySQL).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysInclusive, weeksBetween } from '../../src/modules/reports/reports.period.js';
import { reportQuery } from '../../src/modules/reports/reports.routes.js';
import { createReportsService } from '../../src/modules/reports/reports.service.js';

test('weeks run Monday to Sunday, are cut to the range and cover every day once', () => {
  assert.deepEqual(weeksBetween('2026-12-01', '2026-12-31'), [ // 01/12/2026 is a Tuesday
    { index: 1, from: '2026-12-01', to: '2026-12-06' }, { index: 2, from: '2026-12-07', to: '2026-12-13' },
    { index: 3, from: '2026-12-14', to: '2026-12-20' }, { index: 4, from: '2026-12-21', to: '2026-12-27' },
    { index: 5, from: '2026-12-28', to: '2026-12-31' },
  ]);
  assert.deepEqual(weeksBetween('2026-12-06', '2026-12-07').map(w => [w.from, w.to]), [['2026-12-06', '2026-12-06'], ['2026-12-07', '2026-12-07']]);
  const year = weeksBetween('2028-01-01', '2028-12-31'); // leap year
  assert.equal(year.reduce((sum, w) => sum + daysInclusive(w.from, w.to), 0), 366);
});

test('query needs two real dates in order and nothing else', () => {
  for (const ok of [{ from: '2026-12-01', to: '2026-12-01' }, { from: '2028-01-01', to: '2028-12-31' }]) assert.equal(reportQuery.safeParse(ok).success, true);
  for (const bad of [{}, { from: '2026-12-01' }, { from: '2026-02-29', to: '2026-03-01' }, { from: '2026-12-02', to: '2026-12-01' },
    { from: '01/12/2026', to: '31/12/2026' }, { from: ['2026-12-01', '2026-12-02'], to: '2026-12-03' },
    { from: '2026-12-01', to: '2026-12-02', group: 'day' }]) assert.equal(reportQuery.safeParse(bad).success, false, JSON.stringify(bad));
});

test('money is summed exactly, weeks add up to the totals and equal names stay distinct', async () => {
  const service = createReportsService({ read: async () => ({
    appointments: [{ day: '2026-12-01', status: 'BOOKED', total: 2 }, { day: '2026-12-14', status: 'NO_SHOW', total: '1' }],
    paidOrders: [{ day: '2026-12-01', isPackage: 1, total: 1, amount: '9999999999999.10' }, { day: '2026-12-14', isPackage: 0, total: 2, amount: '0.25' }],
    unpaidOrders: [{ day: '2026-12-14', isPackage: 1, status: 'CANCELLED', total: 1 }, { day: '2026-12-14', isPackage: 0, status: 'PENDING', total: 3 }],
    topServices: [{ serviceId: 1, packageId: 7, name: 'Thư giãn', orderCount: 1, usageCount: '2', revenue: '10.5' }, { serviceId: 1, packageId: null, name: 'Thư giãn', orderCount: 1, usageCount: 0, revenue: '5.00' }],
  }) });
  const report = await service.summary({ from: '2026-12-01', to: '2026-12-20' });
  assert.deepEqual(report.totals, {
    appointments: { total: 3, completed: 0, cancelled: 0, noShow: 1, open: 2 },
    orders: { total: 7, paid: 3, cancelled: 1, package: { total: 2, paid: 1 } },
    revenue: { total: '9999999999999.35', service: '0.25', package: '9999999999999.10' },
  });
  assert.deepEqual(report.weeks.map(w => [w.orders.total, w.revenue.total]), [[1, '9999999999999.10'], [0, '0.00'], [6, '0.25']]);
  assert.deepEqual(report.topServices, [{ name: 'Thư giãn (gói #7)', usageCount: 2, orderCount: 1, revenue: '10.50' }, { name: 'Thư giãn (dịch vụ #1)', usageCount: 0, orderCount: 1, revenue: '5.00' }]);
});
