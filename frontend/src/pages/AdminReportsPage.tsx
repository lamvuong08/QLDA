import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  Banknote,
  Calendar,
  CalendarCheck2,
  ClipboardCheck,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { FeatureNotice } from '../components/FeatureNotice';
import { useAuth } from '../context/AuthContext';
import {
  AppointmentStatusChart,
  InfoHint,
  OrderEfficiencyChart,
  RevenueOverTimeChart,
  RevenueSparkline,
  RevenueStructureChart,
} from '../features/admin-reports/ReportCharts';
import { TopServicesTable, WeeklyBreakdownTable } from '../features/admin-reports/ReportTables';
import {
  averagePaidOrderValue,
  buildReportExcelXml,
  computeChangeDelta,
  currentMonthRange,
  detectReportPreset,
  formatAppointmentBreakdown,
  formatCompactRevenue,
  formatFullRevenue,
  formatPercent,
  formatShortRevenue,
  inclusiveRangeDays,
  moneyToCents,
  presetDateRange,
  previousComparisonRange,
  reportPresets,
  safePercent,
  validateReportRange,
} from '../features/admin-reports/reports';
import type { Metrics, ReportPresetKey, ReportSummary } from '../features/admin-reports/reports';
import { reportErrorMessage } from '../features/admin-reports/reports.api';
import { reportsSource } from '../features/admin-reports/reportsSource';
import { displayDate, spaNow } from '../features/booking/model';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AdminLayout } from '../layouts/AdminLayout';
import { ApiError } from '../services/apiClient';
import '../styles/admin-reports.css';

type ReportState =
  | { status: 'loading' }
  | { status: 'ready'; data: ReportSummary; previousTotals: Metrics | null }
  | { status: 'error'; message: string };

function ReportDateField({ label, value, inputRef, invalid, describedBy, onChange }: {
  label: string;
  value: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  invalid?: boolean;
  describedBy?: string;
  onChange: (value: string) => void;
}) {
  const formatted = value ? displayDate(value) : 'dd/mm/yyyy';
  return (
    <label className={`report-date-field${invalid ? ' is-invalid' : ''}`}>
      <span className="report-date-label">{label}</span>
      <span className="report-date-box">
        <span className={`report-date-display${value ? '' : ' is-placeholder'}`} aria-hidden="true">
          {formatted}
        </span>
        <Calendar size={15} className="report-date-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="date"
          lang="vi-VN"
          value={value}
          aria-label={label}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onClick={event => {
            try { event.currentTarget.showPicker?.(); } catch { /* unsupported in older browsers */ }
          }}
          onChange={event => onChange(event.target.value)}
        />
      </span>
    </label>
  );
}

function DashboardLoadingSkeleton() {
  return (
    <div className="report-skeleton-wrap" role="status" aria-live="polite" aria-busy="true">
      <div className="report-kpi-grid">
        {[1, 2, 3, 4].map(item => (
          <div key={item} className="report-kpi-card">
            <Skeleton width="55%" height="0.875rem" radius={2} />
            <Skeleton width="70%" height="2rem" radius={2} />
            <Skeleton width="85%" height="0.75rem" radius={2} />
          </div>
        ))}
      </div>
      <div className="report-charts-top">
        <div className="admin-card report-chart-card">
          <Skeleton width="42%" height="1.25rem" radius={2} />
          <Skeleton width="100%" height="13rem" radius={2} />
        </div>
        <div className="admin-card report-chart-card">
          <Skeleton width="52%" height="1.25rem" radius={2} />
          <Skeleton width="100%" height="13rem" radius={2} />
        </div>
      </div>
      <span className="admin-sr-only">Đang tải dữ liệu báo cáo kinh doanh…</span>
    </div>
  );
}

export default function AdminReportsPage() {
  const notice = useFeatureNotice();
  const { unauthorized, restore } = useAuth();
  const today = spaNow().date;
  const defaultRange = currentMonthRange(today);

  const [draft, setDraft] = useState(defaultRange);
  const [customActive, setCustomActive] = useState(false);
  const [applied, setApplied] = useState(() => ({ ...defaultRange, seq: 0 }));
  const [filterError, setFilterError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ReportState>({ status: 'loading' });
  const latestRequest = useRef(0);
  const fromInputRef = useRef<HTMLInputElement>(null);

  const activePreset: ReportPresetKey = customActive ? 'custom' : detectReportPreset(draft.from, draft.to, today);

  const reportError = useCallback((cause: unknown) => {
    if (cause instanceof ApiError && cause.status === 401) unauthorized();
    if (cause instanceof ApiError && cause.status === 403 && !cause.code.startsWith('CSRF_')) {
      void restore({ background: true });
    }
    return reportErrorMessage(cause);
  }, [restore, unauthorized]);

  useEffect(() => {
    const requestId = ++latestRequest.current;
    const controller = new AbortController();
    setState({ status: 'loading' });

    const prevRange = previousComparisonRange(applied.from, applied.to);
    const mainPromise = reportsSource.summary(applied.from, applied.to, controller.signal);
    const prevPromise = prevRange
      ? reportsSource.summary(prevRange.from, prevRange.to, controller.signal).catch(() => null)
      : Promise.resolve(null);

    Promise.all([mainPromise, prevPromise]).then(([data, prev]) => {
      if (controller.signal.aborted || requestId !== latestRequest.current) return;
      setState({ status: 'ready', data, previousTotals: prev ? prev.totals : null });
    }).catch(cause => {
      if (controller.signal.aborted || requestId !== latestRequest.current) return;
      setState({ status: 'error', message: reportError(cause) });
    });

    return () => {
      controller.abort();
    };
  }, [applied, attempt, reportError]);

  function selectPreset(key: Exclude<ReportPresetKey, 'custom'>) {
    const next = presetDateRange(key, today);
    setCustomActive(false);
    setFilterError('');
    setDraft(next);
    setApplied(previous => ({ ...next, seq: previous.seq + 1 }));
  }

  function activateCustomRange() {
    setCustomActive(true);
    requestAnimationFrame(() => fromInputRef.current?.focus());
  }

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = validateReportRange(draft.from, draft.to);
    if (message) {
      setFilterError(message);
      return;
    }
    setFilterError('');
    setCustomActive(detectReportPreset(draft.from, draft.to, today) === 'custom');
    setApplied(previous => ({ from: draft.from, to: draft.to, seq: previous.seq + 1 }));
  }

  function resetFilters() {
    const reset = currentMonthRange(today);
    setCustomActive(false);
    setFilterError('');
    setDraft(reset);
    setApplied(previous => ({ ...reset, seq: previous.seq + 1 }));
  }

  function exportExcel() {
    if (state.status !== 'ready') return;
    const xml = buildReportExcelXml(state.data);
    const blob = new Blob(['\uFEFF', xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `bao-cao-kinh-doanh-an-moc_${state.data.from}_${state.data.to}.xls`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportPdf() {
    if (state.status !== 'ready') return;
    window.print();
  }

  const readyData = state.status === 'ready' ? state.data : null;
  const previousTotals = state.status === 'ready' ? state.previousTotals : null;

  const headerActions = (
    <div className="report-header-actions">
      {reportsSource.isMock && (
        <Badge className="report-mock-badge" variant="neutral" label="Dữ liệu mẫu" />
      )}
      <button
        type="button"
        className="report-action-btn"
        disabled={!readyData}
        onClick={exportExcel}
        title="Tải xuống báo cáo định dạng bảng tính Excel (.xls)"
      >
        <FileSpreadsheet size={15} aria-hidden="true" />
        <span>Xuất Excel</span>
      </button>
      <button
        type="button"
        className="report-action-btn"
        disabled={!readyData}
        onClick={exportPdf}
        title="In hoặc lưu báo cáo dưới dạng tệp PDF"
      >
        <Printer size={15} aria-hidden="true" />
        <span>Xuất PDF</span>
      </button>
    </div>
  );

  return (
    <>
      <AdminLayout
        activeItem="reports"
        workspaceLabel="Không gian vận hành"
        title="Báo cáo kinh doanh"
        description="Theo dõi lịch hẹn, đơn hàng và doanh thu hoạt động kinh doanh."
        headerActions={headerActions}
        onUnavailable={notice.showUpcoming}
      >
        <section className="admin-card report-filter-card" aria-label="Bộ lọc thời gian báo cáo">
          <div className="report-preset-row">
            <div className="report-preset-pills" role="group" aria-label="Chọn nhanh kỳ báo cáo">
              {reportPresets.map(preset => (
                <button
                  key={preset.key}
                  type="button"
                  className="report-preset-pill"
                  aria-pressed={activePreset === preset.key}
                  onClick={() => selectPreset(preset.key)}
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                className="report-preset-pill"
                aria-pressed={activePreset === 'custom'}
                onClick={activateCustomRange}
              >
                Tùy chỉnh khoảng ngày
              </button>
            </div>

            <p className="report-period-summary" role="status">
              Kỳ đang xem: <strong>{displayDate(applied.from)} – {displayDate(applied.to)}</strong>
              {' '}<span>({inclusiveRangeDays(applied.from, applied.to)} ngày)</span>
            </p>
          </div>

          <form className="report-filter-bar" onSubmit={applyRange} noValidate>
            <div className="report-filter-controls">
              <ReportDateField
                label="Từ ngày"
                value={draft.from}
                inputRef={fromInputRef}
                invalid={Boolean(filterError)}
                describedBy={filterError ? 'report-filter-error' : undefined}
                onChange={from => {
                  setCustomActive(true);
                  setDraft(current => ({ ...current, from }));
                  if (filterError) setFilterError('');
                }}
              />
              <ReportDateField
                label="Đến ngày"
                value={draft.to}
                invalid={Boolean(filterError)}
                describedBy={filterError ? 'report-filter-error' : undefined}
                onChange={to => {
                  setCustomActive(true);
                  setDraft(current => ({ ...current, to }));
                  if (filterError) setFilterError('');
                }}
              />
              <div className="report-filter-buttons">
                <Button className="spa-button admin-create-button report-apply-button" type="submit" variant="primary" label="Áp dụng" />
                <button type="button" className="admin-secondary-button report-reset-button" onClick={resetFilters}>
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>Đặt lại</span>
                </button>
              </div>
            </div>
            {filterError && (
              <Text as="p" id="report-filter-error" className="report-filter-error" role="alert">
                {filterError}
              </Text>
            )}
          </form>
        </section>

        {state.status === 'loading' ? (
          <DashboardLoadingSkeleton />
        ) : state.status === 'error' ? (
          <section className="admin-card">
            <Stack className="admin-empty report-state-empty" gap={2} align="center">
              <Text as="p" role="alert">{state.message}</Text>
              <Button className="admin-secondary-button" label="Thử lại" onClick={() => setAttempt(value => value + 1)} />
            </Stack>
          </section>
        ) : (() => {
          const { totals, weeks } = state.data;
          const unpaidOrders = Math.max(0, totals.orders.total - totals.orders.paid);
          const completionRate = safePercent(totals.appointments.completed, totals.appointments.total);
          const paymentRate = safePercent(totals.orders.paid, totals.orders.total);
          const aov = averagePaidOrderValue(totals);
          const prevAov = previousTotals ? averagePaidOrderValue(previousTotals) : '0.00';
          const aovDelta = previousTotals && previousTotals.orders.paid > 0
            ? computeChangeDelta(moneyToCents(aov), moneyToCents(prevAov))
            : null;
          const sparkValues = weeks.map(w => moneyToCents(w.revenue.total) / 100);

          return (
            <div className="report-dashboard-content">
              <dl className="report-kpi-grid" aria-label="Chỉ số tổng quan kinh doanh">
                <div className="report-kpi-card">
                  <div className="report-kpi-top">
                    <dt className="report-title-with-tip">
                      <span>Tổng lịch hẹn</span>
                      <InfoHint text="Tổng số lịch đặt phát sinh trong kỳ cùng tỷ lệ lịch đã thực hiện hoàn tất." />
                    </dt>
                    <span className="report-kpi-icon" aria-hidden="true"><CalendarCheck2 size={17} /></span>
                  </div>
                  <dd className="report-kpi-value">{totals.appointments.total}</dd>
                  <dd className="report-kpi-sub">{formatAppointmentBreakdown(totals.appointments)}</dd>
                  <dd className="report-kpi-foot">
                    <span className="report-rate-pill">Tỷ lệ hoàn tất {formatPercent(completionRate)}</span>
                  </dd>
                </div>

                <div className="report-kpi-card">
                  <div className="report-kpi-top">
                    <dt className="report-title-with-tip">
                      <span>Đơn hàng</span>
                      <InfoHint text="Tổng số đơn dịch vụ lẻ và đơn mua gói liệu trình, phân tách đơn đã thu tiền và chưa thanh toán." />
                    </dt>
                    <span className="report-kpi-icon" aria-hidden="true"><ClipboardCheck size={17} /></span>
                  </div>
                  <dd className="report-kpi-value">{totals.orders.total}</dd>
                  <dd className="report-kpi-sub">
                    {totals.orders.paid} đã thanh toán · {unpaidOrders} chưa thanh toán/hủy
                  </dd>
                  <dd className="report-kpi-foot">
                    <span className="report-rate-pill">Tỷ lệ thanh toán {formatPercent(paymentRate)}</span>
                  </dd>
                </div>

                <div className="report-kpi-card">
                  <div className="report-kpi-top">
                    <dt className="report-title-with-tip">
                      <span>Tổng doanh thu</span>
                      <InfoHint text="Doanh thu thực thu từ các đơn hàng đã xác nhận thanh toán trong kỳ báo cáo." />
                    </dt>
                    <span className="report-kpi-icon" aria-hidden="true"><Banknote size={17} /></span>
                  </div>
                  <dd className="report-kpi-value-row">
                    <span className="report-kpi-value">
                      <span aria-hidden="true">{formatCompactRevenue(totals.revenue.total)}</span>
                      <span className="admin-sr-only">{formatFullRevenue(totals.revenue.total)}</span>
                    </span>
                    <RevenueSparkline values={sparkValues} />
                  </dd>
                  <dd className="report-kpi-sub">
                    <span aria-hidden="true">
                      Dịch vụ lẻ {formatShortRevenue(totals.revenue.service)} · Gói {formatShortRevenue(totals.revenue.package)}
                    </span>
                    <span className="admin-sr-only">
                      Dịch vụ lẻ {formatFullRevenue(totals.revenue.service)}, gói liệu trình {formatFullRevenue(totals.revenue.package)}
                    </span>
                  </dd>
                  <dd className="report-kpi-foot">
                    <span className="report-kpi-exact">{formatFullRevenue(totals.revenue.total)}</span>
                  </dd>
                </div>

                <div className="report-kpi-card">
                  <div className="report-kpi-top">
                    <dt className="report-title-with-tip">
                      <span>Giá trị đơn trung bình</span>
                      <InfoHint text="Giá trị thực thu trung bình trên mỗi đơn đã thanh toán (Tổng doanh thu / Số đơn đã thanh toán)." />
                    </dt>
                    <span className="report-kpi-icon" aria-hidden="true"><TrendingUp size={17} /></span>
                  </div>
                  <dd className="report-kpi-value report-kpi-value-md">
                    {formatFullRevenue(aov)}
                  </dd>
                  <dd className="report-kpi-sub">
                    {totals.orders.paid > 0
                      ? `Tính trên ${totals.orders.paid} đơn đã thanh toán`
                      : 'Chưa có đơn đã thanh toán trong kỳ'}
                  </dd>
                  <dd className="report-kpi-foot">
                    {aovDelta ? (
                      <span className={`report-delta-badge report-delta-${aovDelta.direction}`}>
                        {aovDelta.label}
                      </span>
                    ) : (
                      <span className="report-kpi-exact">Chưa đủ dữ liệu kỳ trước để so sánh</span>
                    )}
                  </dd>
                </div>
              </dl>

              <div className="report-charts-top">
                <RevenueOverTimeChart summary={state.data} previousTotals={previousTotals} />
                <RevenueStructureChart totals={totals} />
              </div>

              <div className="report-charts-bottom">
                <AppointmentStatusChart appointments={totals.appointments} />
                <OrderEfficiencyChart orders={totals.orders} />
              </div>

              <WeeklyBreakdownTable summary={state.data} />
              <TopServicesTable summary={state.data} />
            </div>
          );
        })()}
      </AdminLayout>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
