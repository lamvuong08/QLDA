import { ApiError } from '../../services/apiClient.ts';
import { centsToMoney, moneyToCents, splitIntoWeeks, sumMetrics, validateReportRange, zeroMetrics } from './reports.ts';
import type { Metrics, ReportSummary, ReportsSource, TopServiceItem } from './reports.ts';

const sampleWeeks: readonly Metrics[] = [
  {
    appointments: { total: 8, completed: 6, cancelled: 2, noShow: 0, open: 0 },
    orders: { total: 4, paid: 3 },
    revenue: { total: '6200000.00', service: '2200000.00', package: '4000000.00' },
  },
  {
    appointments: { total: 16, completed: 12, cancelled: 4, noShow: 0, open: 0 },
    orders: { total: 8, paid: 7 },
    revenue: { total: '12400000.00', service: '4000000.00', package: '8400000.00' },
  },
];

// Sample service breakdown weights summing to 18,600,000 VND when both sample weeks are included.
const sampleServiceCatalog: readonly { name: string; baseUsage: number; baseOrders: number; shareWeight: number }[] = [
  { name: 'Gói An Nhiên – Thư giãn toàn thân', baseUsage: 6, baseOrders: 3, shareWeight: 0.344086 },
  { name: 'Gói Chăm sóc da chuyên sâu 5 buổi', baseUsage: 5, baseOrders: 2, shareWeight: 0.322581 },
  { name: 'Massage đá nóng thảo mộc', baseUsage: 4, baseOrders: 3, shareWeight: 0.172043 },
  { name: 'Chăm sóc da mặt thiên nhiên', baseUsage: 2, baseOrders: 1, shareWeight: 0.096774 },
  { name: 'Gội đầu dưỡng sinh cổ vai gáy', baseUsage: 1, baseOrders: 1, shareWeight: 0.064516 },
];

function buildSampleTopServices(totals: Metrics): TopServiceItem[] {
  const totalCents = moneyToCents(totals.revenue.total);
  if (totalCents <= 0) return [];
  const fullSampleCents = 18_600_000 * 100;
  const ratio = Math.min(1.5, Math.max(0.25, totalCents / fullSampleCents));

  let allocated = 0;
  return sampleServiceCatalog.map((entry, idx) => {
    const isLast = idx === sampleServiceCatalog.length - 1;
    const itemCents = isLast
      ? Math.max(0, totalCents - allocated)
      : Math.round((totalCents * entry.shareWeight) / 10000) * 10000;
    allocated += itemCents;
    return {
      name: entry.name,
      usageCount: Math.max(1, Math.round(entry.baseUsage * ratio)),
      orderCount: Math.max(1, Math.round(entry.baseOrders * ratio)),
      revenue: centsToMoney(itemCents),
    };
  });
}

export function buildMockReportSummary(from: string, to: string): ReportSummary {
  if (validateReportRange(from, to)) {
    throw new ApiError(400, 'VALIDATION_ERROR');
  }
  const weeks = splitIntoWeeks(from, to).map(range => ({
    ...range,
    ...(sampleWeeks[range.index - 1] ?? zeroMetrics()),
  }));
  const totals = sumMetrics(weeks);
  return {
    from,
    to,
    totals,
    weeks,
    topServices: buildSampleTopServices(totals),
  };
}

export function createMockReportsApi(): ReportsSource {
  return {
    isMock: true,
    async summary(from: string, to: string, signal?: AbortSignal): Promise<ReportSummary> {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      return buildMockReportSummary(from, to);
    },
  };
}

export const mockReportsApi: ReportsSource = createMockReportsApi();
