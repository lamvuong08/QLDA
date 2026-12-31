import type { ReactNode } from 'react';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { ArrowUpRight, CircleAlert, RotateCw } from 'lucide-react';
import type { DashboardResourceState } from './useDashboardResource';

type KpiCardProps<T> = {
  title: string;
  href: string;
  icon: ReactNode;
  state: DashboardResourceState<T>;
  onRetry: () => void;
  renderValue: (data: T) => { value: string; subline: string; compactValue?: boolean };
};

/**
 * Clickable dashboard metric card with independent loading and error+retry states.
 * Never renders fallback `0` when the underlying API fails, and never nests `<button>` inside `<a>`.
 */
export function DashboardKpiCard<T>({
  title,
  href,
  icon,
  state,
  onRetry,
  renderValue,
}: KpiCardProps<T>) {
  if (state.status === 'error') {
    return (
      <div className="admin-card dash-kpi-card dash-kpi-card-error" role="alert">
        <div className="dash-kpi-head">
          <span className="dash-kpi-title">{title}</span>
          <span className="dash-kpi-icon dash-kpi-icon-error" aria-hidden="true">
            <CircleAlert size={17} />
          </span>
        </div>
        <p className="dash-error-text">{state.message}</p>
        <div className="dash-error-actions">
          <button type="button" className="dash-retry-btn" onClick={onRetry}>
            <RotateCw size={14} aria-hidden="true" />
            <span>Thử lại</span>
          </button>
          <a href={href} className="dash-inline-link">
            <span>Mở trang</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    );
  }

  if (state.status === 'loading') {
    return (
      <a href={href} className="admin-card dash-kpi-card dash-kpi-link" aria-busy="true">
        <div className="dash-kpi-head">
          <span className="dash-kpi-title">{title}</span>
          <span className="dash-kpi-icon" aria-hidden="true">{icon}</span>
        </div>
        <div className="dash-kpi-skeleton" role="status">
          <Skeleton width="68%" height="1.75rem" radius={2} />
          <Skeleton width="85%" height="0.95rem" radius={2} />
          <span className="admin-sr-only">Đang tải {title}…</span>
        </div>
      </a>
    );
  }

  const { value, subline, compactValue } = renderValue(state.data);

  return (
    <a href={href} className="admin-card dash-kpi-card dash-kpi-link">
      <div className="dash-kpi-head">
        <span className="dash-kpi-title">{title}</span>
        <span className="dash-kpi-icon" aria-hidden="true">{icon}</span>
      </div>
      <strong className={compactValue ? 'dash-kpi-value dash-kpi-value-compact' : 'dash-kpi-value'}>
        {value}
      </strong>
      <span className="dash-kpi-subline">
        <span>{subline}</span>
        <ArrowUpRight size={14} className="dash-kpi-arrow" aria-hidden="true" />
      </span>
    </a>
  );
}

type PanelProps<T> = {
  title: string;
  subtitle?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
  state: DashboardResourceState<T>;
  onRetry: () => void;
  isEmpty: (data: T) => boolean;
  emptyMessage: string;
  children: (data: T) => ReactNode;
};

/** Independent list section with loading skeleton, error + retry button, and empty message. */
export function DashboardPanel<T>({
  title,
  subtitle,
  viewAllHref,
  viewAllLabel = 'Xem tất cả',
  state,
  onRetry,
  isEmpty,
  emptyMessage,
  children,
}: PanelProps<T>) {
  return (
    <section className="admin-card dash-panel" aria-label={title}>
      <header className="dash-panel-header">
        <div className="dash-panel-heading">
          <h2 className="dash-panel-title">{title}</h2>
          {subtitle && <span className="dash-panel-badge">{subtitle}</span>}
        </div>
        {viewAllHref && (
          <a href={viewAllHref} className="dash-view-all">
            <span>{viewAllLabel}</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        )}
      </header>

      {state.status === 'loading' && (
        <div className="dash-panel-loading" role="status" aria-busy="true">
          <Skeleton width="100%" height="3rem" radius={2} />
          <Skeleton width="100%" height="3rem" radius={2} />
          <Skeleton width="100%" height="3rem" radius={2} />
          <span className="admin-sr-only">Đang tải {title}…</span>
        </div>
      )}

      {state.status === 'error' && (
        <div className="dash-panel-state dash-panel-error" role="alert">
          <span className="dash-state-icon" aria-hidden="true">
            <CircleAlert size={18} />
          </span>
          <p className="dash-error-text">{state.message}</p>
          <button type="button" className="dash-retry-btn" onClick={onRetry}>
            <RotateCw size={14} aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      {state.status === 'ready' && (
        isEmpty(state.data)
          ? <p className="dash-panel-empty">{emptyMessage}</p>
          : <div className="dash-panel-body">{children(state.data)}</div>
      )}
    </section>
  );
}
