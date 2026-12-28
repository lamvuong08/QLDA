import { Drawer } from '@astryxdesign/core/Drawer';
import { Heading } from '@astryxdesign/core/Heading';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Calendar, CalendarDays, CircleAlert, Clock, FileText, Info, Sparkles, TriangleAlert, UserRound, X } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { appointmentStatuses } from '../admin-shifts/appointments';
import type { AppointmentStatus } from '../admin-shifts/appointments';
import { displayDate } from '../booking/model';
import { durationMinutes } from './model';
import type { StaffAppointment } from './model';

/** Vietnamese dd/MM/yyyy date input powered by the browser's native calendar picker. */
export function DateField({ id, label, value, min, max, compact = false, ariaLabel, onChange }: {
  id?: string; label?: string; value: string; min?: string; max?: string; compact?: boolean; ariaLabel?: string;
  onChange: (date: string) => void;
}) {
  const text = value ? displayDate(value) : 'dd/mm/yyyy';
  const control = (
    <span className={`sa-date-control${compact ? ' sa-control-sm' : ''}${value ? '' : ' is-placeholder'}`}>
      <span className="sa-date-text" aria-hidden="true">{text}</span>
      <Calendar size={15} className="sa-date-icon" aria-hidden="true" />
      <input id={id} type="date" lang="vi-VN" value={value} min={min} max={max} aria-label={ariaLabel ?? label}
        onClick={event => {
          try { event.currentTarget.showPicker?.(); } catch { /* unsupported in older engines */ }
        }}
        onChange={event => { if (event.target.value) onChange(event.target.value); }} />
    </span>
  );
  if (!label) return control;
  return (
    <label className="sa-field">
      <span className="sa-field-label">{label}</span>
      {control}
    </label>
  );
}

/** Compact, non-intrusive inline notification aligned with An Mộc Spa's sage/cream palette. */
export function InlineNotice({ tone = 'info', title, description, role }: {
  tone?: 'info' | 'warning'; title: string; description?: string; role?: 'status' | 'alert';
}) {
  const IconComponent = tone === 'warning' ? TriangleAlert : Info;
  return (
    <div className={`sa-notice sa-notice-${tone}`} role={role ?? (tone === 'warning' ? 'alert' : 'status')}>
      <IconComponent size={15} className="sa-notice-icon" aria-hidden="true" />
      <p className="sa-notice-body">
        <strong className="sa-notice-title">{title}</strong>
        {description && <><span className="sa-notice-sep" aria-hidden="true">·</span><span>{description}</span></>}
      </p>
    </div>
  );
}

/** Same colours as the calendar cards; shows nothing guessed when the server sent no status. */
export function StatusBadge({ status, fallback = 'Chưa có dữ liệu' }: { status?: AppointmentStatus; fallback?: string }) {
  return status
    ? <span className={`sa-badge sa-status-${status}`}>{appointmentStatuses[status].label}</span>
    : <span className="sa-muted">{fallback}</span>;
}

export function LoadState({ loading, error, onRetry, children }: { loading: boolean; error?: string; onRetry: () => void; children: ReactNode }) {
  if (loading) {
    return (
      <div className="sa-card sa-loading-card" role="status" aria-live="polite" aria-busy="true">
        <div className="sa-loading-head">
          <Skeleton width="10rem" height="2rem" radius={2} />
          <Skeleton width="13rem" height="1.5rem" radius={2} />
          <Skeleton width="11rem" height="2rem" radius={2} />
        </div>
        <div className="sa-loading-body">
          <Skeleton width="100%" height="3.25rem" radius={2} />
          <Skeleton width="100%" height="3.25rem" radius={2} />
          <Skeleton width="100%" height="3.25rem" radius={2} />
          <Skeleton width="100%" height="3.25rem" radius={2} />
        </div>
        <span className="admin-sr-only">Đang tải lịch hẹn…</span>
      </div>
    );
  }
  if (error) {
    return (
      <div className="sa-card sa-state-box sa-state-error" role="alert">
        <span className="sa-state-icon" aria-hidden="true"><CircleAlert size={20} /></span>
        <strong className="sa-state-title">Không tải được lịch hẹn</strong>
        <p className="sa-state-desc">{error}</p>
        <button type="button" className="sa-btn sa-btn-primary" onClick={onRetry}>Thử lại</button>
      </div>
    );
  }
  return <>{children}</>;
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'KH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppointmentDetailDialog({ item, staffName, onClose }: {
  item: StaffAppointment | null; staffName: string; fallbackFocus?: RefObject<HTMLElement | null>; onClose: () => void;
}) {
  return (
    <Drawer isOpen={Boolean(item)} onOpenChange={open => { if (!open) onClose(); }} width={432}
      label={item ? `Chi tiết lịch hẹn của ${item.customerName}` : 'Chi tiết lịch hẹn'} className="admin-dialog shift-drawer sa-drawer">
      {item && (
        <div className="shift-drawer-content sa-drawer-content">
          <header className="sa-drawer-header">
            <Heading level={2} className="admin-card-title">Chi tiết lịch hẹn</Heading>
            <button type="button" className="sa-icon-btn" aria-label="Đóng chi tiết lịch hẹn" onClick={onClose}>
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <div className="sa-drawer-hero">
            <span className="sa-avatar" aria-hidden="true">{initialsOf(item.customerName)}</span>
            <div className="sa-drawer-hero-copy">
              <strong>{item.customerName}</strong>
              <span><Sparkles size={13} aria-hidden="true" />{item.serviceName}</span>
            </div>
            {item.status && <StatusBadge status={item.status} />}
          </div>

          <dl className="sa-drawer-facts">
            <div>
              <dt><CalendarDays size={15} aria-hidden="true" />Ngày hẹn</dt>
              <dd>{displayDate(item.date, true)}</dd>
            </div>
            <div>
              <dt><Clock size={15} aria-hidden="true" />Khung giờ</dt>
              <dd>{item.starts} – {item.ends} <span className="sa-muted">({durationMinutes(item)} phút)</span></dd>
            </div>
            <div>
              <dt><UserRound size={15} aria-hidden="true" />Nhân viên phụ trách</dt>
              <dd>{staffName}</dd>
            </div>
            <div>
              <dt><Clock size={15} aria-hidden="true" />Ca làm việc</dt>
              <dd>{item.shiftStarts} – {item.shiftEnds}</dd>
            </div>
            <div>
              <dt><Info size={15} aria-hidden="true" />Trạng thái</dt>
              <dd><StatusBadge status={item.status} fallback="Chưa có dữ liệu từ máy chủ" /></dd>
            </div>
            <div>
              <dt><FileText size={15} aria-hidden="true" />Ghi chú đặt lịch</dt>
              <dd className="sa-muted">Chưa có dữ liệu từ máy chủ</dd>
            </div>
          </dl>

          <p className="sa-drawer-note">
            Máy chủ hiện chưa cung cấp API dành cho nhân viên để xem ghi chú hoặc cập nhật trạng thái (xác nhận, hoàn thành, hủy lịch), nên các thao tác này chưa hiển thị.
          </p>

          <div className="sa-drawer-footer">
            <button type="button" className="sa-btn sa-btn-block" onClick={onClose}>Đóng</button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
