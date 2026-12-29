import { addDays, weekStart } from '../admin-shifts/shifts.ts';
import { displayDate, isDate, spaNow } from '../booking/model.ts';
import { formatOrderPrice } from '../orders/orderPresentation.ts';

export type Metrics = {
  appointments: { total: number; completed: number; cancelled: number; noShow: number; open: number };
  orders: { total: number; paid: number };
  revenue: { total: string; service: string; package: string };
};

export type ReportWeek = { index: number; from: string; to: string } & Metrics;

export type TopServiceItem = {
  name: string;
  usageCount: number;
  orderCount: number;
  revenue: string;
};

export type ReportSummary = {
  from: string;
  to: string;
  totals: Metrics;
  weeks: ReportWeek[];
  /** Optional: `undefined`/`null` when the backend endpoint has not implemented per-service aggregation yet. */
  topServices?: TopServiceItem[] | null;
};

export type ReportsSource = {
  readonly isMock: boolean;
  summary(from: string, to: string, signal?: AbortSignal): Promise<ReportSummary>;
};

export type ReportPresetKey = 'today' | 'last7' | 'last30' | 'thisMonth' | 'lastMonth' | 'custom';

export const reportPresets: readonly { key: Exclude<ReportPresetKey, 'custom'>; label: string }[] = [
  { key: 'today', label: 'Hôm nay' },
  { key: 'last7', label: '7 ngày qua' },
  { key: 'last30', label: '30 ngày qua' },
  { key: 'thisMonth', label: 'Tháng này' },
  { key: 'lastMonth', label: 'Tháng trước' },
];

export const maxReportRangeDays = 366;
const dayMs = 86_400_000;
const decimalMoney = /^\d{1,15}(?:\.\d{1,2})?$/;
const compactFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const percentFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

const utcMs = (date: string) => Date.parse(`${date}T00:00:00Z`);

export function isMoneyString(value: unknown): value is string {
  return typeof value === 'string' && decimalMoney.test(value);
}

/** Convert decimal VND string (up to 2 fraction digits) into integer cents for exact arithmetic. */
export function moneyToCents(amount: string): number {
  const [whole, fraction = ''] = amount.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
}

export function centsToMoney(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  const whole = Math.floor(safe / 100);
  const fraction = String(safe % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}

/** First and last day of the month containing `today` (defaults to Vietnam current date). */
export function currentMonthRange(today = spaNow().date): { from: string; to: string } {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const from = `${today.slice(0, 7)}-01`;
  const to = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return { from, to };
}

export function previousMonthRange(today = spaNow().date): { from: string; to: string } {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const prevEnd = new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10);
  return { from: `${prevEnd.slice(0, 7)}-01`, to: prevEnd };
}

export function presetDateRange(preset: Exclude<ReportPresetKey, 'custom'>, today = spaNow().date): { from: string; to: string } {
  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'last7':
      return { from: addDays(today, -6), to: today };
    case 'last30':
      return { from: addDays(today, -29), to: today };
    case 'thisMonth':
      return currentMonthRange(today);
    case 'lastMonth':
      return previousMonthRange(today);
  }
}

export function detectReportPreset(from: string, to: string, today = spaNow().date): ReportPresetKey {
  for (const item of reportPresets) {
    const range = presetDateRange(item.key, today);
    if (range.from === from && range.to === to) return item.key;
  }
  return 'custom';
}

/** Immediately preceding period of the exact same inclusive length, used for period-over-period comparison. */
export function previousComparisonRange(from: string, to: string): { from: string; to: string } | null {
  if (validateReportRange(from, to)) return null;
  const days = inclusiveRangeDays(from, to);
  return { from: addDays(from, -days), to: addDays(from, -1) };
}

export function inclusiveRangeDays(from: string, to: string): number {
  return Math.round((utcMs(to) - utcMs(from)) / dayMs) + 1;
}

/** Returns a Vietnamese validation error message, or '' when valid. */
export function validateReportRange(from: string, to: string): string {
  if (!from.trim() || !to.trim()) return 'Vui lòng chọn đủ từ ngày và đến ngày.';
  if (!isDate(from) || !isDate(to)) return 'Ngày đã chọn không hợp lệ.';
  if (to < from) return 'Từ ngày không được sau đến ngày.';
  if (inclusiveRangeDays(from, to) > maxReportRangeDays) {
    return `Khoảng thời gian báo cáo tối đa là ${maxReportRangeDays} ngày.`;
  }
  return '';
}

/** Splits [from, to] into Monday–Sunday weeks, clipping the first and last week to [from, to]. */
export function splitIntoWeeks(from: string, to: string): { index: number; from: string; to: string }[] {
  if (!isDate(from) || !isDate(to) || to < from) return [];
  const weeks: { index: number; from: string; to: string }[] = [];
  let cursor = from;
  let index = 1;
  while (cursor <= to) {
    const sunday = addDays(weekStart(cursor), 6);
    const weekEnd = sunday < to ? sunday : to;
    weeks.push({ index, from: cursor, to: weekEnd });
    cursor = addDays(weekEnd, 1);
    index += 1;
  }
  return weeks;
}

export function zeroMetrics(): Metrics {
  return {
    appointments: { total: 0, completed: 0, cancelled: 0, noShow: 0, open: 0 },
    orders: { total: 0, paid: 0 },
    revenue: { total: '0.00', service: '0.00', package: '0.00' },
  };
}

export function sumMetrics(list: readonly Metrics[]): Metrics {
  let total = 0, completed = 0, cancelled = 0, noShow = 0, open = 0;
  let ordersTotal = 0, ordersPaid = 0;
  let revTotal = 0, revService = 0, revPackage = 0;

  for (const item of list) {
    total += item.appointments.total;
    completed += item.appointments.completed;
    cancelled += item.appointments.cancelled;
    noShow += item.appointments.noShow;
    open += item.appointments.open;
    ordersTotal += item.orders.total;
    ordersPaid += item.orders.paid;
    revTotal += moneyToCents(item.revenue.total);
    revService += moneyToCents(item.revenue.service);
    revPackage += moneyToCents(item.revenue.package);
  }

  return {
    appointments: { total, completed, cancelled, noShow, open },
    orders: { total: ordersTotal, paid: ordersPaid },
    revenue: {
      total: centsToMoney(revTotal),
      service: centsToMoney(revService),
      package: centsToMoney(revPackage),
    },
  };
}

export function hasReportActivity(summary: Pick<ReportSummary, 'totals'>): boolean {
  const { appointments, orders, revenue } = summary.totals;
  return appointments.total > 0 || orders.total > 0 || moneyToCents(revenue.total) > 0;
}

/** Percentage in [0, 100] rounded to 1 decimal place. */
export function safePercent(part: number, whole: number): number {
  if (whole <= 0 || part <= 0) return 0;
  return Math.min(100, Math.round((part / whole) * 1000) / 10);
}

export function formatPercent(value: number): string {
  return `${percentFormatter.format(value)}%`;
}

/** Average paid order value in VND decimal string; '0.00' when no paid orders exist. */
export function averagePaidOrderValue(metrics: Pick<Metrics, 'orders' | 'revenue'>): string {
  if (metrics.orders.paid <= 0) return '0.00';
  return centsToMoney(moneyToCents(metrics.revenue.total) / metrics.orders.paid);
}

export type PeriodDelta = { percent: number; direction: 'up' | 'down' | 'flat'; label: string };

export function computeChangeDelta(currentCents: number, previousCents: number): PeriodDelta | null {
  if (previousCents <= 0) return null;
  const raw = Math.round(((currentCents - previousCents) / previousCents) * 1000) / 10;
  const direction = raw > 0 ? 'up' : raw < 0 ? 'down' : 'flat';
  const sign = raw > 0 ? '+' : '';
  return {
    percent: raw,
    direction,
    label: `${sign}${percentFormatter.format(raw)}% so với kỳ trước`,
  };
}

export type TimeBucketMode = 'day' | 'week' | 'month';

export type RevenueChartBucket = {
  key: string;
  shortLabel: string;
  rangeLabel: string;
  total: string;
  service: string;
  package: string;
  totalVnd: number;
  serviceVnd: number;
  packageVnd: number;
  appointments: number;
  paidOrders: number;
};

/** Chooses natural chart granularity from the selected range and builds clean time-series buckets. */
export function buildRevenueBuckets(summary: ReportSummary, preferredMode?: TimeBucketMode): {
  mode: TimeBucketMode;
  canToggleMonth: boolean;
  buckets: RevenueChartBucket[];
} {
  const singleDay = summary.from === summary.to;
  const distinctMonths = new Set(summary.weeks.map(week => week.from.slice(0, 7)));
  const canToggleMonth = !singleDay && distinctMonths.size >= 2;
  const defaultMode: TimeBucketMode = singleDay ? 'day' : summary.weeks.length > 10 && canToggleMonth ? 'month' : 'week';
  const mode: TimeBucketMode = singleDay
    ? 'day'
    : preferredMode === 'month' && canToggleMonth
      ? 'month'
      : preferredMode === 'week'
        ? 'week'
        : defaultMode;

  if (mode === 'month') {
    const grouped = new Map<string, ReportWeek[]>();
    for (const week of summary.weeks) {
      const monthKey = week.from.slice(0, 7);
      const list = grouped.get(monthKey) ?? [];
      list.push(week);
      grouped.set(monthKey, list);
    }
    const buckets: RevenueChartBucket[] = [...grouped.entries()].map(([monthKey, weeks]) => {
      const summed = sumMetrics(weeks);
      const [year, month] = monthKey.split('-');
      return {
        key: monthKey,
        shortLabel: `T${Number(month)}/${year.slice(2)}`,
        rangeLabel: `Tháng ${Number(month)}/${year}`,
        total: summed.revenue.total,
        service: summed.revenue.service,
        package: summed.revenue.package,
        totalVnd: moneyToCents(summed.revenue.total) / 100,
        serviceVnd: moneyToCents(summed.revenue.service) / 100,
        packageVnd: moneyToCents(summed.revenue.package) / 100,
        appointments: summed.appointments.total,
        paidOrders: summed.orders.paid,
      };
    });
    return { mode, canToggleMonth, buckets };
  }

  const buckets: RevenueChartBucket[] = summary.weeks.map(week => ({
    key: `w-${week.index}`,
    shortLabel: mode === 'day' ? displayDate(week.from).slice(0, 5) : `T${week.index}`,
    rangeLabel: mode === 'day' ? displayDate(week.from, true) : `Tuần ${week.index} (${formatWeekRange(week.from, week.to)})`,
    total: week.revenue.total,
    service: week.revenue.service,
    package: week.revenue.package,
    totalVnd: moneyToCents(week.revenue.total) / 100,
    serviceVnd: moneyToCents(week.revenue.service) / 100,
    packageVnd: moneyToCents(week.revenue.package) / 100,
    appointments: week.appointments.total,
    paidOrders: week.orders.paid,
  }));
  return { mode, canToggleMonth, buckets };
}

export type RankedTopService = TopServiceItem & { rank: number; sharePercent: number };

/** Sorts top services strictly by revenue descending and computes each item's revenue share %. */
export function rankTopServices(items: readonly TopServiceItem[], totalRevenue: string): RankedTopService[] {
  const totalCents = moneyToCents(totalRevenue);
  const denominator = totalCents > 0
    ? totalCents
    : items.reduce((acc, item) => acc + moneyToCents(item.revenue), 0);

  return [...items]
    .sort((a, b) => moneyToCents(b.revenue) - moneyToCents(a.revenue) || b.usageCount - a.usageCount || a.name.localeCompare(b.name, 'vi'))
    .map((item, idx) => ({
      ...item,
      rank: idx + 1,
      sharePercent: safePercent(moneyToCents(item.revenue), denominator),
    }));
}

/** Full VND currency string, e.g. "6.200.000 đ". */
export function formatFullRevenue(amount: string): string {
  return formatOrderPrice(amount);
}

/** Headline compact VND string for the revenue KPI card, e.g. "18,6 triệu". */
export function formatCompactRevenue(amount: string): string {
  const vnd = moneyToCents(amount) / 100;
  if (vnd >= 1_000_000_000) return `${compactFormatter.format(vnd / 1_000_000_000)} tỷ`;
  if (vnd >= 1_000_000) return `${compactFormatter.format(vnd / 1_000_000)} triệu`;
  return formatOrderPrice(amount);
}

/** Short VND string for the revenue breakdown subtitle, e.g. "6,2tr", "12,4tr". */
export function formatShortRevenue(amount: string): string {
  const vnd = moneyToCents(amount) / 100;
  if (vnd >= 1_000_000_000) return `${compactFormatter.format(vnd / 1_000_000_000)} tỷ`;
  if (vnd >= 1_000_000) return `${compactFormatter.format(vnd / 1_000_000)}tr`;
  return formatOrderPrice(amount);
}

/** Appointment KPI card subtitle: "18 hoàn tất · 6 hủy" (+ "· N không đến", "· N chưa xong" when > 0). */
export function formatAppointmentBreakdown(appointments: Metrics['appointments']): string {
  const parts = [`${appointments.completed} hoàn tất`, `${appointments.cancelled} hủy`];
  if (appointments.noShow > 0) parts.push(`${appointments.noShow} không đến`);
  if (appointments.open > 0) parts.push(`${appointments.open} chưa xong`);
  return parts.join(' · ');
}

/** Week date range display: "01/12 – 06/12" (includes year when crossing year boundary). */
export function formatWeekRange(from: string, to: string): string {
  const crossYear = from.slice(0, 4) !== to.slice(0, 4);
  const start = crossYear ? displayDate(from) : displayDate(from).slice(0, 5);
  const end = crossYear ? displayDate(to) : displayDate(to).slice(0, 5);
  return from === to ? start : `${start} – ${end}`;
}

function escapeXml(text: string | number): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Builds a valid Excel 2003 SpreadsheetML (.xls) UTF-8 workbook containing KPI summary, weekly details, and top services. */
export function buildReportExcelXml(summary: ReportSummary): string {
  const { totals } = summary;
  const unpaid = Math.max(0, totals.orders.total - totals.orders.paid);
  const completionRate = formatPercent(safePercent(totals.appointments.completed, totals.appointments.total));
  const paymentRate = formatPercent(safePercent(totals.orders.paid, totals.orders.total));
  const aov = moneyToCents(averagePaidOrderValue(totals)) / 100;

  const cell = (val: string | number, type: 'String' | 'Number' = typeof val === 'number' ? 'Number' : 'String', style = 'Cell') =>
    `<Cell ss:StyleID="${style}"><Data ss:Type="${type}">${escapeXml(val)}</Data></Cell>`;

  const summaryRows = [
    `<Row>${cell('BÁO CÁO KINH DOANH AN MỘC SPA', 'String', 'Title')}</Row>`,
    `<Row>${cell(`Kỳ báo cáo: ${displayDate(summary.from)} – ${displayDate(summary.to)}`, 'String', 'Sub')}</Row>`,
    '<Row/>',
    `<Row>${cell('Chỉ số tổng quan', 'String', 'Head')}${cell('Giá trị', 'String', 'Head')}${cell('Chi tiết', 'String', 'Head')}</Row>`,
    `<Row>${cell('Tổng lịch hẹn')}${cell(totals.appointments.total, 'Number')}${cell(`${formatAppointmentBreakdown(totals.appointments)} (Tỷ lệ hoàn tất: ${completionRate})`)}</Row>`,
    `<Row>${cell('Tổng đơn hàng')}${cell(totals.orders.total, 'Number')}${cell(`${totals.orders.paid} đã thanh toán · ${unpaid} chưa thanh toán/hủy (Tỷ lệ: ${paymentRate})`)}</Row>`,
    `<Row>${cell('Tổng doanh thu thực thu (VNĐ)')}${cell(moneyToCents(totals.revenue.total) / 100, 'Number', 'Money')}${cell(`Dịch vụ lẻ: ${formatFullRevenue(totals.revenue.service)} · Gói liệu trình: ${formatFullRevenue(totals.revenue.package)}`)}</Row>`,
    `<Row>${cell('Giá trị đơn trung bình (VNĐ)')}${cell(aov, 'Number', 'Money')}${cell('Tính trên các đơn hàng đã thanh toán')}</Row>`,
  ].join('');

  const weeklyRows = [
    `<Row>${['Tuần', 'Khoảng thời gian', 'Lịch đặt', 'Hoàn tất', 'Đã hủy', 'Đơn hàng', 'Doanh thu dịch vụ (VNĐ)', 'Doanh thu gói liệu trình (VNĐ)', 'Tổng doanh thu (VNĐ)'].map(h => cell(h, 'String', 'Head')).join('')}</Row>`,
    ...summary.weeks.map(w => `<Row>${[
      cell(`Tuần ${w.index}`),
      cell(`${displayDate(w.from)} – ${displayDate(w.to)}`),
      cell(w.appointments.total, 'Number'),
      cell(w.appointments.completed, 'Number'),
      cell(w.appointments.cancelled, 'Number'),
      cell(w.orders.total, 'Number'),
      cell(moneyToCents(w.revenue.service) / 100, 'Number', 'Money'),
      cell(moneyToCents(w.revenue.package) / 100, 'Number', 'Money'),
      cell(moneyToCents(w.revenue.total) / 100, 'Number', 'Money'),
    ].join('')}</Row>`),
    `<Row>${[
      cell('Tổng cộng', 'String', 'Total'),
      cell(`${displayDate(summary.from)} – ${displayDate(summary.to)}`, 'String', 'Total'),
      cell(totals.appointments.total, 'Number', 'Total'),
      cell(totals.appointments.completed, 'Number', 'Total'),
      cell(totals.appointments.cancelled, 'Number', 'Total'),
      cell(totals.orders.total, 'Number', 'Total'),
      cell(moneyToCents(totals.revenue.service) / 100, 'Number', 'TotalMoney'),
      cell(moneyToCents(totals.revenue.package) / 100, 'Number', 'TotalMoney'),
      cell(moneyToCents(totals.revenue.total) / 100, 'Number', 'TotalMoney'),
    ].join('')}</Row>`,
  ].join('');

  const ranked = summary.topServices ? rankTopServices(summary.topServices, totals.revenue.total) : null;
  const serviceRows = ranked
    ? [
        `<Row>${['Hạng', 'Tên dịch vụ', 'Số lượt sử dụng', 'Số đơn hàng', 'Doanh thu (VNĐ)', 'Tỷ trọng'].map(h => cell(h, 'String', 'Head')).join('')}</Row>`,
        ...ranked.map(s => `<Row>${[
          cell(s.rank, 'Number'),
          cell(s.name),
          cell(s.usageCount, 'Number'),
          cell(s.orderCount, 'Number'),
          cell(moneyToCents(s.revenue) / 100, 'Number', 'Money'),
          cell(formatPercent(s.sharePercent)),
        ].join('')}</Row>`),
      ].join('')
    : `<Row>${cell('Máy chủ chưa cung cấp dữ liệu thống kê chi tiết theo dịch vụ.')}</Row>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Title"><Font ss:Bold="1" ss:Size="14"/></Style>
  <Style ss:ID="Sub"><Font ss:Italic="1" ss:Size="10"/></Style>
  <Style ss:ID="Head"><Font ss:Bold="1"/><Interior ss:Color="#E7EEE7" ss:Pattern="Solid"/></Style>
  <Style ss:ID="Cell"><Font ss:Size="11"/></Style>
  <Style ss:ID="Money"><Font ss:Size="11"/><NumberFormat ss:Format="#,##0"/></Style>
  <Style ss:ID="Total"><Font ss:Bold="1"/><Interior ss:Color="#F8F5EE" ss:Pattern="Solid"/></Style>
  <Style ss:ID="TotalMoney"><Font ss:Bold="1"/><Interior ss:Color="#F8F5EE" ss:Pattern="Solid"/><NumberFormat ss:Format="#,##0"/></Style>
 </Styles>
 <Worksheet ss:Name="Tong quan"><Table>${summaryRows}</Table></Worksheet>
 <Worksheet ss:Name="Chi tiet theo tuan"><Table>${weeklyRows}</Table></Worksheet>
 <Worksheet ss:Name="Top dich vu"><Table>${serviceRows}</Table></Worksheet>
</Workbook>`;
}
