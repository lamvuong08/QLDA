import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import { isDate } from '../booking/model.ts';
import { isMoneyString } from './reports.ts';
import type { Metrics, ReportSummary, ReportsSource, ReportWeek, TopServiceItem } from './reports.ts';

const path = '/admin/reports/summary';
const record = (value: unknown) =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
const count = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
const positiveInt = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0;
const invalid = () => new ApiError(200, 'INVALID_RESPONSE');

export function parseMetrics(value: unknown): Metrics {
  const row = record(value);
  const appointments = record(row?.appointments);
  const orders = record(row?.orders);
  const revenue = record(row?.revenue);

  if (
    !appointments
    || !count(appointments.total)
    || !count(appointments.completed)
    || !count(appointments.cancelled)
    || !count(appointments.noShow)
    || !count(appointments.open)
    || appointments.completed + appointments.cancelled + appointments.noShow + appointments.open > appointments.total
  ) {
    throw invalid();
  }

  if (!orders || !count(orders.total) || !count(orders.paid) || orders.paid > orders.total) {
    throw invalid();
  }

  if (!revenue || !isMoneyString(revenue.total) || !isMoneyString(revenue.service) || !isMoneyString(revenue.package)) {
    throw invalid();
  }

  return {
    appointments: {
      total: appointments.total,
      completed: appointments.completed,
      cancelled: appointments.cancelled,
      noShow: appointments.noShow,
      open: appointments.open,
    },
    orders: { total: orders.total, paid: orders.paid },
    revenue: { total: revenue.total, service: revenue.service, package: revenue.package },
  };
}

function parseWeek(value: unknown, expectedIndex: number, minDate: string, maxDate: string): ReportWeek {
  const row = record(value);
  if (
    !row
    || !positiveInt(row.index)
    || row.index !== expectedIndex
    || typeof row.from !== 'string'
    || !isDate(row.from)
    || typeof row.to !== 'string'
    || !isDate(row.to)
    || row.to < row.from
    || row.from < minDate
    || row.to > maxDate
  ) {
    throw invalid();
  }
  return { index: row.index, from: row.from, to: row.to, ...parseMetrics(row) };
}

function parseTopService(value: unknown): TopServiceItem {
  const row = record(value);
  if (
    !row
    || typeof row.name !== 'string'
    || !row.name.trim()
    || !count(row.usageCount)
    || !count(row.orderCount)
    || !isMoneyString(row.revenue)
  ) {
    throw invalid();
  }
  return {
    name: row.name.trim(),
    usageCount: row.usageCount,
    orderCount: row.orderCount,
    revenue: row.revenue,
  };
}

export function parseReportSummary(value: unknown): ReportSummary {
  const row = record(value);
  if (
    !row
    || typeof row.from !== 'string'
    || !isDate(row.from)
    || typeof row.to !== 'string'
    || !isDate(row.to)
    || row.to < row.from
    || !Array.isArray(row.weeks)
  ) {
    throw invalid();
  }
  const totals = parseMetrics(row.totals);
  const weeks = row.weeks.map((week, idx) => parseWeek(week, idx + 1, row.from as string, row.to as string));
  let topServices: TopServiceItem[] | null = null;
  if (row.topServices !== undefined && row.topServices !== null) {
    if (!Array.isArray(row.topServices)) throw invalid();
    topServices = row.topServices.map(parseTopService);
  }
  return { from: row.from, to: row.to, totals, weeks, topServices };
}

export function createReportsApi(request: ApiRequest = apiRequest): ReportsSource {
  return {
    isMock: false,
    async summary(from: string, to: string, signal?: AbortSignal): Promise<ReportSummary> {
      const params = new URLSearchParams({ from, to });
      const response = await request<unknown>(`${path}?${params}`, signal ? { signal } : undefined);
      return parseReportSummary(response.body.data);
    },
  };
}

export const reportsApi: ReportsSource = createReportsApi();

const messages: Record<string, string> = {
  VALIDATION_ERROR: 'Khoảng ngày báo cáo không hợp lệ. Vui lòng kiểm tra lại.',
  REPORT_RANGE_TOO_LARGE: 'Khoảng thời gian báo cáo tối đa là 366 ngày.',
  NETWORK_ERROR: 'Không thể kết nối đến máy chủ. Vui lòng thử lại.',
  TIMEOUT: 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.',
};

export function reportErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Đã xảy ra lỗi. Vui lòng thử lại.';
  if (error.code.startsWith('CSRF_')) return 'Không xác minh được yêu cầu. Vui lòng thử lại.';
  if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (error.status === 403) return 'Bạn không có quyền truy cập báo cáo.';
  return messages[error.code] ?? 'Máy chủ gặp lỗi. Vui lòng thử lại sau.';
}
