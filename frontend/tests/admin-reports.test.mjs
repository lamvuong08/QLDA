import test from 'node:test';
import assert from 'node:assert/strict';
import {
  averagePaidOrderValue,
  buildReportExcelXml,
  buildRevenueBuckets,
  computeChangeDelta,
  currentMonthRange,
  detectReportPreset,
  formatAppointmentBreakdown,
  formatCompactRevenue,
  formatFullRevenue,
  formatPercent,
  formatShortRevenue,
  formatWeekRange,
  hasReportActivity,
  inclusiveRangeDays,
  moneyToCents,
  presetDateRange,
  previousComparisonRange,
  rankTopServices,
  safePercent,
  splitIntoWeeks,
  sumMetrics,
  validateReportRange,
  zeroMetrics,
} from '../src/features/admin-reports/reports.ts';
import { createReportsApi, reportErrorMessage, reportsApi } from '../src/features/admin-reports/reports.api.ts';
import { buildMockReportSummary, mockReportsApi } from '../src/features/admin-reports/reports.mock.ts';
import { reportsSource } from '../src/features/admin-reports/reportsSource.ts';
import { adminReportsPath } from '../src/features/admin-reports/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';
import { ApiError } from '../src/services/apiClient.ts';

const fakeApi = data => {
  const calls = [];
  const api = createReportsApi(async (path, options) => {
    calls.push({ path, ...options });
    return { status: 200, body: { success: true, message: 'OK', data } };
  });
  return { calls, api };
};

test('validates report date ranges with inclusive 366-day boundary and computes time presets', () => {
  const today = '2026-12-29';
  assert.deepEqual(currentMonthRange(today), { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(currentMonthRange('2024-02-10'), { from: '2024-02-01', to: '2024-02-29' });

  assert.deepEqual(presetDateRange('today', today), { from: '2026-12-29', to: '2026-12-29' });
  assert.deepEqual(presetDateRange('last7', today), { from: '2026-12-23', to: '2026-12-29' });
  assert.deepEqual(presetDateRange('last30', today), { from: '2026-11-30', to: '2026-12-29' });
  assert.deepEqual(presetDateRange('lastMonth', today), { from: '2026-11-01', to: '2026-11-30' });
  assert.equal(detectReportPreset('2026-12-01', '2026-12-31', today), 'thisMonth');
  assert.equal(detectReportPreset('2026-12-05', '2026-12-20', today), 'custom');
  assert.deepEqual(previousComparisonRange('2026-12-08', '2026-12-14'), { from: '2026-12-01', to: '2026-12-07' });

  // Inclusive 366 days passes; 367 days fails
  assert.equal(inclusiveRangeDays('2024-01-01', '2024-12-31'), 366);
  assert.equal(validateReportRange('2024-01-01', '2024-12-31'), '');

  assert.equal(inclusiveRangeDays('2024-01-01', '2025-01-01'), 367);
  assert.match(validateReportRange('2024-01-01', '2025-01-01'), /366/);

  for (const [from, to] of [['', '2026-12-31'], ['2026-12-01', ''], ['2026-02-29', '2026-03-01'], ['2026-12-15', '2026-12-14']]) {
    assert.notEqual(validateReportRange(from, to), '', `${from} -> ${to}`);
  }
});

test('formats compact, short, and full VND amounts, KPI ratios, AOV, and deltas', () => {
  assert.equal(formatCompactRevenue('18600000.00'), '18,6 triệu');
  assert.equal(formatShortRevenue('6200000.00'), '6,2tr');
  assert.equal(formatShortRevenue('12400000.00'), '12,4tr');
  assert.equal(formatFullRevenue('6200000.00'), '6.200.000 đ');
  assert.equal(formatFullRevenue('18600000.00'), '18.600.000 đ');
  assert.equal(formatCompactRevenue('0.00'), '0 đ');
  assert.equal(formatCompactRevenue('550000.00'), '550.000 đ');
  assert.equal(formatCompactRevenue('1500000000.00'), '1,5 tỷ');

  assert.equal(safePercent(18, 24), 75);
  assert.equal(formatPercent(safePercent(10, 12)), '83,3%');
  assert.equal(averagePaidOrderValue({ orders: { total: 12, paid: 10 }, revenue: { total: '18600000.00', service: '6200000.00', package: '12400000.00' } }), '1860000.00');
  assert.equal(averagePaidOrderValue({ orders: { total: 2, paid: 0 }, revenue: { total: '0.00', service: '0.00', package: '0.00' } }), '0.00');

  const up = computeChangeDelta(1860000, 1550000);
  assert.equal(up.direction, 'up');
  assert.match(up.label, /^\+20%/);
  assert.equal(computeChangeDelta(100000, 0), null);

  assert.equal(
    formatAppointmentBreakdown({ total: 24, completed: 18, cancelled: 6, noShow: 0, open: 0 }),
    '18 hoàn tất · 6 hủy',
  );
  assert.equal(
    formatAppointmentBreakdown({ total: 29, completed: 18, cancelled: 6, noShow: 2, open: 3 }),
    '18 hoàn tất · 6 hủy · 2 không đến · 3 chưa xong',
  );
  assert.equal(formatWeekRange('2026-12-01', '2026-12-06'), '01/12 – 06/12');
  assert.equal(formatWeekRange('2026-12-28', '2027-01-03'), '28/12/2026 – 03/01/2027');
});

test('splits December 2026 into 5 Monday-to-Sunday clipped weeks and builds day/week/month chart buckets', () => {
  const weeks = splitIntoWeeks('2026-12-01', '2026-12-31');
  assert.equal(weeks.length, 5);
  assert.deepEqual(weeks, [
    { index: 1, from: '2026-12-01', to: '2026-12-06' },
    { index: 2, from: '2026-12-07', to: '2026-12-13' },
    { index: 3, from: '2026-12-14', to: '2026-12-20' },
    { index: 4, from: '2026-12-21', to: '2026-12-27' },
    { index: 5, from: '2026-12-28', to: '2026-12-31' },
  ]);

  const singleDay = buildRevenueBuckets(buildMockReportSummary('2026-12-29', '2026-12-29'));
  assert.equal(singleDay.mode, 'day');
  assert.equal(singleDay.buckets.length, 1);

  const quarter = buildRevenueBuckets(buildMockReportSummary('2026-10-01', '2026-12-31'));
  assert.equal(quarter.mode, 'month');
  assert.equal(quarter.canToggleMonth, true);
  assert.equal(quarter.buckets.length, 3);
});

test('mock report summary totals equal sum of weeks, ranks top services descending, and exports valid Excel XML', async () => {
  assert.equal(reportsSource, reportsApi);
  assert.equal(reportsSource.isMock, false);

  const december = await mockReportsApi.summary('2026-12-01', '2026-12-31');
  assert.equal(december.weeks.length, 5);
  assert.deepEqual(december.totals, sumMetrics(december.weeks));
  assert.deepEqual(december.totals, {
    appointments: { total: 24, completed: 18, cancelled: 6, noShow: 0, open: 0 },
    orders: { total: 12, paid: 10 },
    revenue: { total: '18600000.00', service: '6200000.00', package: '12400000.00' },
  });
  assert.deepEqual(december.weeks[2], { index: 3, from: '2026-12-14', to: '2026-12-20', ...zeroMetrics() });
  assert.equal(hasReportActivity(december), true);

  const ranked = rankTopServices(december.topServices, december.totals.revenue.total);
  assert.equal(ranked.length, 5);
  for (let i = 1; i < ranked.length; i += 1) {
    assert.ok(moneyToCents(ranked[i - 1].revenue) >= moneyToCents(ranked[i].revenue));
  }

  const xml = buildReportExcelXml(december);
  assert.match(xml, /Worksheet ss:Name="Tong quan"/);
  assert.match(xml, /Worksheet ss:Name="Chi tiet theo tuan"/);
  assert.match(xml, /Worksheet ss:Name="Top dich vu"/);

  const firstWeekOnly = buildMockReportSummary('2026-12-01', '2026-12-05');
  assert.equal(firstWeekOnly.weeks.length, 1);
  assert.deepEqual(firstWeekOnly.totals, sumMetrics(firstWeekOnly.weeks));
  assert.equal(hasReportActivity({ totals: zeroMetrics() }), false);
});

test('real API calls /admin/reports/summary, accepts optional topServices, and rejects malformed responses', async () => {
  const validPayload = buildMockReportSummary('2026-12-01', '2026-12-31');
  const { calls, api } = fakeApi(validPayload);
  assert.equal(api.isMock, false);

  const result = await api.summary('2026-12-01', '2026-12-31');
  assert.deepEqual(result, validPayload);
  assert.equal(calls[0].path, '/admin/reports/summary?from=2026-12-01&to=2026-12-31');

  // When backend has not implemented topServices yet, parseReportSummary returns topServices: null cleanly
  const { topServices: _omitted, ...withoutTopServices } = validPayload;
  const parsedWithoutTop = await fakeApi(withoutTopServices).api.summary('2026-12-01', '2026-12-31');
  assert.equal(parsedWithoutTop.topServices, null);

  const malformedPayloads = [
    null,
    { ...validPayload, from: '01/12/2026' },
    { ...validPayload, from: '2026-12-31', to: '2026-12-01' },
    { ...validPayload, totals: { ...validPayload.totals, revenue: { total: '18,6tr', service: '0', package: '0' } } },
    { ...validPayload, totals: { ...validPayload.totals, orders: { total: 4, paid: 5 } } },
    { ...validPayload, totals: { ...validPayload.totals, appointments: { total: 5, completed: 4, cancelled: 2, noShow: 0, open: 0 } } },
    { ...validPayload, weeks: [{ ...validPayload.weeks[0], index: 2 }] },
    { ...validPayload, weeks: [{ ...validPayload.weeks[0], to: '2027-01-05' }] },
    { ...validPayload, topServices: [{ name: '', usageCount: 1, orderCount: 1, revenue: '1000.00' }] },
  ];

  for (const bad of malformedPayloads) {
    await assert.rejects(fakeApi(bad).api.summary('2026-12-01', '2026-12-31'), { code: 'INVALID_RESPONSE' });
  }

  assert.match(reportErrorMessage(new ApiError(403, 'FORBIDDEN')), /quyền/);
  assert.doesNotMatch(reportErrorMessage(new ApiError(500, 'INTERNAL_ERROR')), /INTERNAL/);
});

test('only ADMIN can return to the basic reports route after login', () => {
  const withQuery = `${adminReportsPath}?from=2026-12-01&to=2026-12-31`;
  assert.equal(loginDestination(adminReportsPath, 'ADMIN'), adminReportsPath);
  assert.equal(loginDestination(withQuery, 'ADMIN'), withQuery);
  assert.equal(loginDestination(adminReportsPath, 'STAFF'), '/nhan-vien');
  assert.equal(loginDestination(adminReportsPath, 'CUSTOMER'), '/ho-so');
});
