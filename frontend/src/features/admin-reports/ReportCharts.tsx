import { useState } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Info } from 'lucide-react';
import {
  buildRevenueBuckets,
  computeChangeDelta,
  formatCompactRevenue,
  formatFullRevenue,
  formatPercent,
  formatShortRevenue,
  moneyToCents,
  safePercent,
} from './reports';
import type { Metrics, ReportSummary, TimeBucketMode } from './reports';

export function InfoHint({ text }: { text: string }) {
  return (
    <span className="report-info-tip" tabIndex={0} role="note" aria-label={text} data-tip={text}>
      <Info size={14} aria-hidden="true" />
    </span>
  );
}

/** Minimalist SVG sparkline used inside KPI cards when multi-week revenue exists. */
export function RevenueSparkline({ values }: { values: readonly number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const width = 96;
  const height = 26;
  const pad = 3;
  const points = values.map((val, idx) => {
    const x = pad + (idx / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - (val / max) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  return (
    <svg className="report-sparkline" viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
      <polyline fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" points={points} />
    </svg>
  );
}

function niceAxisCeiling(maxValue: number): number {
  if (maxValue <= 0) return 1_000_000;
  const magnitude = 10 ** Math.floor(Math.log10(maxValue));
  const normalized = maxValue / magnitude;
  const step = normalized <= 1.5 ? 1.5 : normalized <= 2 ? 2 : normalized <= 3 ? 3 : normalized <= 5 ? 5 : normalized <= 8 ? 8 : 10;
  return step * magnitude;
}

export function RevenueOverTimeChart({ summary, previousTotals }: {
  summary: ReportSummary;
  previousTotals: Metrics | null;
}) {
  const [preferredMode, setPreferredMode] = useState<TimeBucketMode | undefined>(undefined);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const { mode, canToggleMonth, buckets } = buildRevenueBuckets(summary, preferredMode);
  const maxBucket = Math.max(...buckets.map(b => b.totalVnd), 0);
  const ceiling = niceAxisCeiling(maxBucket);
  const yTicks = [1, 0.75, 0.5, 0.25, 0].map(ratio => Math.round(ceiling * ratio));
  const hasRevenue = moneyToCents(summary.totals.revenue.total) > 0;

  const revDelta = previousTotals
    ? computeChangeDelta(moneyToCents(summary.totals.revenue.total), moneyToCents(previousTotals.revenue.total))
    : null;

  const activeBucket = activeIdx !== null && buckets[activeIdx] ? buckets[activeIdx] : null;
  const modeLabel = mode === 'day' ? 'Theo ngày' : mode === 'month' ? 'Theo tháng' : 'Theo tuần';

  return (
    <section className="admin-card report-chart-card report-chart-wide" aria-labelledby="chart-revenue-time">
      <header className="report-chart-head">
        <div className="report-chart-title-wrap">
          <div className="report-title-with-tip">
            <Heading level={2} id="chart-revenue-time" className="admin-card-title">Doanh thu theo thời gian</Heading>
            <InfoHint text="Biểu đồ cột chồng thể hiện doanh thu thực thu (VNĐ) chia theo gói liệu trình và dịch vụ lẻ trong từng mốc thời gian." />
          </div>
          <p className="report-chart-sub">
            Đơn vị: VNĐ · {modeLabel}
            {revDelta && (
              <span className={`report-delta report-delta-${revDelta.direction}`}> · {revDelta.label}</span>
            )}
          </p>
        </div>

        <div className="report-chart-controls">
          <div className="report-legend-inline" aria-label="Chú thích doanh thu">
            <span><i className="report-swatch report-swatch-pkg" aria-hidden="true" />Gói liệu trình</span>
            <span><i className="report-swatch report-swatch-svc" aria-hidden="true" />Dịch vụ lẻ</span>
          </div>
          {canToggleMonth && (
            <div className="report-granularity-switch" role="group" aria-label="Đơn vị thời gian biểu đồ">
              <button type="button" aria-pressed={mode === 'week'} onClick={() => { setPreferredMode('week'); setActiveIdx(null); }}>Tuần</button>
              <button type="button" aria-pressed={mode === 'month'} onClick={() => { setPreferredMode('month'); setActiveIdx(null); }}>Tháng</button>
            </div>
          )}
        </div>
      </header>

      {!hasRevenue ? (
        <p className="admin-empty report-chart-empty" role="status">Chưa phát sinh doanh thu trong kỳ đã chọn.</p>
      ) : (
        <div className="report-bar-stage">
          <div className="report-bar-tooltip-bar" aria-live="polite">
            {activeBucket ? (
              <p>
                <strong>{activeBucket.rangeLabel}:</strong> Tổng <strong>{formatFullRevenue(activeBucket.total)}</strong>
                {' '}<span>(Gói: {formatFullRevenue(activeBucket.package)} · Dịch vụ lẻ: {formatFullRevenue(activeBucket.service)} · {activeBucket.paidOrders} đơn TT)</span>
              </p>
            ) : (
              <p className="report-tip-placeholder">
                Di chuột hoặc nhấn chọn cột để xem chi tiết doanh thu từng mốc ({buckets.length} mốc).
                {previousTotals && moneyToCents(previousTotals.revenue.total) > 0 && (
                  <> Kỳ trước cùng độ dài: <strong>{formatFullRevenue(previousTotals.revenue.total)}</strong>.</>
                )}
              </p>
            )}
          </div>

          <div className="report-bar-plot">
            <div className="report-y-axis" aria-hidden="true">
              {yTicks.map(val => (
                <span key={val}>{val === 0 ? '0 đ' : formatShortRevenue(`${val}.00`)}</span>
              ))}
            </div>

            <div className="report-bars-area">
              <div className="report-gridlines" aria-hidden="true">
                {yTicks.map(val => <i key={val} />)}
              </div>

              <div className="report-bars-track" role="list" aria-label="Cột doanh thu theo thời gian">
                {buckets.map((bucket, idx) => {
                  const totalPct = ceiling > 0 ? Math.min(100, (bucket.totalVnd / ceiling) * 100) : 0;
                  const pkgShare = bucket.totalVnd > 0 ? (bucket.packageVnd / bucket.totalVnd) * 100 : 0;
                  const svcShare = bucket.totalVnd > 0 ? (bucket.serviceVnd / bucket.totalVnd) * 100 : 0;
                  const isActive = activeIdx === idx;

                  return (
                    <div key={bucket.key} className="report-bar-col" role="listitem">
                      <button
                        type="button"
                        className={`report-bar-hit${isActive ? ' is-active' : ''}`}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onMouseLeave={() => setActiveIdx(current => (current === idx ? null : current))}
                        onFocus={() => setActiveIdx(idx)}
                        onBlur={() => setActiveIdx(current => (current === idx ? null : current))}
                        aria-label={`${bucket.rangeLabel}: tổng doanh thu ${formatFullRevenue(bucket.total)}, gói ${formatFullRevenue(bucket.package)}, dịch vụ lẻ ${formatFullRevenue(bucket.service)}`}
                      >
                        {bucket.totalVnd > 0 && (
                          <span className="report-bar-top-val" aria-hidden="true">
                            {formatShortRevenue(bucket.total)}
                          </span>
                        )}
                        <span className="report-bar-stack" style={{ height: `${Math.max(totalPct, bucket.totalVnd > 0 ? 4 : 1)}%` }}>
                          {svcShare > 0 && <i className="report-bar-seg-svc" style={{ height: `${svcShare}%` }} />}
                          {pkgShare > 0 && <i className="report-bar-seg-pkg" style={{ height: `${pkgShare}%` }} />}
                        </span>
                      </button>
                      <span className="report-x-label" title={bucket.rangeLabel}>{bucket.shortLabel}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function RevenueStructureChart({ totals }: { totals: Metrics }) {
  const [hovered, setHovered] = useState<'package' | 'service' | null>(null);
  const totalCents = moneyToCents(totals.revenue.total);
  const pkgCents = moneyToCents(totals.revenue.package);
  const svcCents = moneyToCents(totals.revenue.service);
  const pkgPct = safePercent(pkgCents, totalCents);
  const svcPct = svcCents > 0 ? Math.max(0, Math.round((100 - pkgPct) * 10) / 10) : 0;

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const pkgArc = (pkgPct / 100) * circumference;
  const svcArc = (svcPct / 100) * circumference;

  return (
    <section className="admin-card report-chart-card" aria-labelledby="chart-revenue-mix">
      <header className="report-chart-head">
        <div className="report-chart-title-wrap">
          <div className="report-title-with-tip">
            <Heading level={2} id="chart-revenue-mix" className="admin-card-title">Cơ cấu doanh thu</Heading>
            <InfoHint text="Tỷ trọng đóng góp doanh thu thực thu giữa gói liệu trình nhiều buổi và dịch vụ đặt lẻ." />
          </div>
          <p className="report-chart-sub">Phân bổ theo loại hình sản phẩm</p>
        </div>
      </header>

      {totalCents <= 0 ? (
        <p className="admin-empty report-chart-empty" role="status">Chưa có doanh thu để phân tích cơ cấu.</p>
      ) : (
        <div className="report-donut-layout">
          <div className="report-donut-figure">
            <svg viewBox="0 0 140 140" className="report-donut-svg" role="img" aria-label={`Gói liệu trình ${formatPercent(pkgPct)}, Dịch vụ lẻ ${formatPercent(svcPct)}`}>
              <circle cx="70" cy="70" r={radius} className="report-donut-track" />
              {pkgPct > 0 && (
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  className={`report-donut-seg report-donut-pkg${hovered === 'package' ? ' is-hovered' : ''}`}
                  strokeDasharray={`${pkgArc} ${circumference}`}
                  strokeDashoffset={0}
                  onMouseEnter={() => setHovered('package')}
                  onMouseLeave={() => setHovered(null)}
                />
              )}
              {svcPct > 0 && (
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  className={`report-donut-seg report-donut-svc${hovered === 'service' ? ' is-hovered' : ''}`}
                  strokeDasharray={`${svcArc} ${circumference}`}
                  strokeDashoffset={-pkgArc}
                  onMouseEnter={() => setHovered('service')}
                  onMouseLeave={() => setHovered(null)}
                />
              )}
            </svg>
            <div className="report-donut-center">
              <strong>
                {hovered === 'package'
                  ? formatPercent(pkgPct)
                  : hovered === 'service'
                    ? formatPercent(svcPct)
                    : formatCompactRevenue(totals.revenue.total)}
              </strong>
              <span>
                {hovered === 'package' ? 'Gói liệu trình' : hovered === 'service' ? 'Dịch vụ lẻ' : 'Thực thu'}
              </span>
            </div>
          </div>

          <ul className="report-mix-legend" aria-label="Chi tiết cơ cấu doanh thu">
            <li
              className={hovered === 'package' ? 'is-active' : undefined}
              onMouseEnter={() => setHovered('package')}
              onMouseLeave={() => setHovered(null)}
            >
              <div className="report-mix-label">
                <i className="report-swatch report-swatch-pkg" aria-hidden="true" />
                <span>Gói liệu trình</span>
              </div>
              <div className="report-mix-values">
                <strong>{formatFullRevenue(totals.revenue.package)}</strong>
                <span>{formatPercent(pkgPct)}</span>
              </div>
            </li>
            <li
              className={hovered === 'service' ? 'is-active' : undefined}
              onMouseEnter={() => setHovered('service')}
              onMouseLeave={() => setHovered(null)}
            >
              <div className="report-mix-label">
                <i className="report-swatch report-swatch-svc" aria-hidden="true" />
                <span>Dịch vụ lẻ</span>
              </div>
              <div className="report-mix-values">
                <strong>{formatFullRevenue(totals.revenue.service)}</strong>
                <span>{formatPercent(svcPct)}</span>
              </div>
            </li>
          </ul>
        </div>
      )}
    </section>
  );
}

export function AppointmentStatusChart({ appointments }: { appointments: Metrics['appointments'] }) {
  const { total, completed, open, cancelled, noShow } = appointments;
  const rows = [
    { key: 'completed', label: 'Hoàn tất', count: completed, pct: safePercent(completed, total), tone: 'completed' },
    { key: 'open', label: 'Đã xác nhận / Chờ phục vụ', count: open, pct: safePercent(open, total), tone: 'open' },
    { key: 'cancelled', label: 'Đã hủy', count: cancelled, pct: safePercent(cancelled, total), tone: 'cancelled' },
    ...(noShow > 0 ? [{ key: 'noShow', label: 'Không đến', count: noShow, pct: safePercent(noShow, total), tone: 'muted' }] : []),
  ];

  return (
    <section className="admin-card report-chart-card" aria-labelledby="chart-appt-status">
      <header className="report-chart-head">
        <div className="report-chart-title-wrap">
          <div className="report-title-with-tip">
            <Heading level={2} id="chart-appt-status" className="admin-card-title">Trạng thái lịch hẹn</Heading>
            <InfoHint text="Phân bổ kết quả thực hiện lịch hẹn trong kỳ. Nhóm 'Đã xác nhận / Chờ phục vụ' gộp các lịch đang mở chưa kết thúc." />
          </div>
          <p className="report-chart-sub">Tổng cộng {total} lịch hẹn trong kỳ</p>
        </div>
      </header>

      {total <= 0 ? (
        <p className="admin-empty report-chart-empty" role="status">Chưa có lịch hẹn trong kỳ này.</p>
      ) : (
        <div className="report-status-stack">
          <div className="report-segmented-bar" role="img" aria-label={`Hoàn tất ${completed}, Đang mở ${open}, Đã hủy ${cancelled}`}>
            {rows.filter(r => r.pct > 0).map(row => (
              <span
                key={row.key}
                className={`report-seg-${row.tone}`}
                style={{ width: `${row.pct}%` }}
                title={`${row.label}: ${row.count} lịch (${formatPercent(row.pct)})`}
              />
            ))}
          </div>

          <ul className="report-progress-list">
            {rows.map(row => (
              <li key={row.key}>
                <div className="report-progress-head">
                  <span className="report-progress-name">
                    <i className={`report-dot report-seg-${row.tone}`} aria-hidden="true" />
                    {row.label}
                  </span>
                  <span className="report-progress-nums">
                    <strong>{row.count}</strong> lịch · {formatPercent(row.pct)}
                  </span>
                </div>
                <div className="report-progress-track" aria-hidden="true">
                  <span className={`report-seg-${row.tone}`} style={{ width: `${row.pct}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function OrderEfficiencyChart({ orders }: { orders: Metrics['orders'] }) {
  const { total, paid } = orders;
  const unpaid = Math.max(0, total - paid);
  const paidPct = safePercent(paid, total);
  const unpaidPct = total > 0 ? Math.max(0, Math.round((100 - paidPct) * 10) / 10) : 0;

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const paidArc = (paidPct / 100) * circumference;

  return (
    <section className="admin-card report-chart-card" aria-labelledby="chart-order-efficiency">
      <header className="report-chart-head">
        <div className="report-chart-title-wrap">
          <div className="report-title-with-tip">
            <Heading level={2} id="chart-order-efficiency" className="admin-card-title">Hiệu quả đơn hàng</Heading>
            <InfoHint text="Tỷ lệ chuyển đổi thanh toán thành công trên tổng số đơn hàng phát sinh trong kỳ." />
          </div>
          <p className="report-chart-sub">Tỷ lệ hoàn tất thu tiền đơn hàng</p>
        </div>
      </header>

      {total <= 0 ? (
        <p className="admin-empty report-chart-empty" role="status">Chưa phát sinh đơn hàng trong kỳ này.</p>
      ) : (
        <div className="report-efficiency-layout">
          <div className="report-gauge-box">
            <svg viewBox="0 0 108 108" className="report-gauge-svg" role="img" aria-label={`Tỷ lệ thanh toán thành công ${formatPercent(paidPct)}`}>
              <circle cx="54" cy="54" r={radius} className="report-donut-track" />
              {paidPct > 0 && (
                <circle
                  cx="54"
                  cy="54"
                  r={radius}
                  className="report-donut-seg report-donut-pkg"
                  strokeDasharray={`${paidArc} ${circumference}`}
                />
              )}
            </svg>
            <div className="report-gauge-center">
              <strong>{formatPercent(paidPct)}</strong>
              <span>Thành công</span>
            </div>
          </div>

          <dl className="report-efficiency-stats">
            <div>
              <dt>Tổng số đơn hàng</dt>
              <dd><strong>{total}</strong> đơn</dd>
            </div>
            <div>
              <dt>Đơn đã thanh toán</dt>
              <dd className="report-text-green"><strong>{paid}</strong> đơn ({formatPercent(paidPct)})</dd>
            </div>
            <div>
              <dt>Chưa thanh toán / Hủy</dt>
              <dd><strong>{unpaid}</strong> đơn ({formatPercent(unpaidPct)})</dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
