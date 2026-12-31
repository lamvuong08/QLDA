import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode, RefObject } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Heading } from '@astryxdesign/core/Heading';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Stack } from '@astryxdesign/core/Stack';
import {
  Ban,
  Calendar,
  CalendarDays,
  CircleAlert,
  Clock,
  CreditCard,
  FileText,
  Hash,
  Info,
  ReceiptText,
  Sparkles,
  TriangleAlert,
  UserRound,
  X,
} from 'lucide-react';
import { WorkspaceDialog } from '../../components/WorkspaceDialog';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { appointmentStatuses } from '../admin-shifts/appointments';
import type { AppointmentStatus } from '../admin-shifts/appointments';
import { displayDate } from '../booking/model';
import { displayOrderCode } from '../orders/orderPresentation';
import { staffOrderPath } from '../staff-orders/routes';
import { durationMinutes, evaluateAppointmentActions, shiftHoursLabel } from './model';
import type { StaffAppointment } from './model';
import {
  isUncertainWriteError,
  staffAppointmentErrorMessage,
  staffAppointmentsApi,
  staffPaymentStatuses,
} from './staffAppointments.api';
import type { StaffAppointmentDetail, StaffTransitionStatus } from './staffAppointments.api';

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
export function StatusBadge({ status, fallback = '—' }: { status?: AppointmentStatus; fallback?: string }) {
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

type DetailLoadState =
  | { status: 'loading' }
  | { status: 'ready'; data: StaffAppointmentDetail }
  | { status: 'error'; message: string };

type ConfirmKind = 'NO_SHOW' | 'COMPLETED' | 'CANCELLED';

const transitionSuccessLabels: Record<StaffTransitionStatus, string> = {
  CHECKED_IN: 'Đã tiếp nhận khách hàng.',
  IN_SERVICE: 'Đã bắt đầu thực hiện dịch vụ.',
  COMPLETED: 'Đã xác nhận hoàn thành lịch hẹn.',
  NO_SHOW: 'Đã ghi nhận khách không đến.',
  CANCELLED: 'Đã hủy lịch hẹn.',
};

const defaultOrderHref = (orderId: number) => staffOrderPath(orderId);
const defaultPaymentHref = (orderId: number) => staffOrderPath(orderId, 'thanh-toan');

export function AppointmentDetailDialog({
  item,
  staffName = '',
  isAdmin = false,
  orderHref = defaultOrderHref,
  paymentHref = defaultPaymentHref,
  fallbackFocus,
  onClose,
  onUpdated,
}: {
  item: StaffAppointment | null;
  staffName?: string;
  isAdmin?: boolean;
  orderHref?: (orderId: number) => string;
  paymentHref?: ((orderId: number) => string) | null;
  fallbackFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}) {
  const { unauthorized } = useAuth();
  const drawerBodyRef = useRef<HTMLDivElement | null>(null);
  const saving = useRef(false);
  const activeVisitId = item?.id ?? null;

  const [detailState, setDetailState] = useState<DetailLoadState>({ status: 'loading' });
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);
  const [needsVerify, setNeedsVerify] = useState<StaffTransitionStatus | null>(null);
  const [confirmKind, setConfirmKind] = useState<ConfirmKind | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [dialogError, setDialogError] = useState('');

  const loadDetail = useCallback(async (visitId: number, silent = false) => {
    if (!silent) setDetailState({ status: 'loading' });
    try {
      const data = await staffAppointmentsApi.detail(visitId);
      setDetailState({ status: 'ready', data });
      setNowMs(Date.now());
      return data;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) unauthorized();
      if (!silent) {
        setDetailState({ status: 'error', message: staffAppointmentErrorMessage(cause, { isAdmin }) });
      }
      return null;
    }
  }, [isAdmin, unauthorized]);

  useEffect(() => {
    setFeedback(null);
    setNeedsVerify(null);
    setConfirmKind(null);
    setCancelReason('');
    setReasonError('');
    setDialogError('');
    if (!activeVisitId) return;

    const controller = new AbortController();
    setDetailState({ status: 'loading' });
    setNowMs(Date.now());
    staffAppointmentsApi.detail(activeVisitId, controller.signal).then(data => {
      if (!controller.signal.aborted) {
        setDetailState({ status: 'ready', data });
        setNowMs(Date.now());
      }
    }).catch(cause => {
      if (controller.signal.aborted) return;
      if (cause instanceof ApiError && cause.status === 401) unauthorized();
      setDetailState({ status: 'error', message: staffAppointmentErrorMessage(cause, { isAdmin }) });
    });
    return () => controller.abort();
  }, [activeVisitId, isAdmin, unauthorized]);

  // Re-evaluate UTC+7 time boundaries while the drawer remains open.
  useEffect(() => {
    if (!activeVisitId) return;
    const tick = () => setNowMs(Date.now());
    const interval = window.setInterval(tick, 5_000);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', tick);
    };
  }, [activeVisitId]);

  const detail = detailState.status === 'ready' && detailState.data.id === activeVisitId ? detailState.data : null;
  const visit = detail ?? item;
  const actions = visit ? evaluateAppointmentActions(visit, nowMs) : null;
  const displayedOrder = visit ? displayOrderCode({ id: visit.orderId, code: visit.orderCode }) : '';

  function openConfirm(kind: ConfirmKind) {
    if (saving.current || busy || needsVerify !== null) return;
    setFeedback(null);
    setDialogError('');
    setReasonError('');
    if (kind === 'CANCELLED') setCancelReason('');
    setConfirmKind(kind);
  }

  function closeConfirm() {
    if (saving.current || busy) return;
    setConfirmKind(null);
    setDialogError('');
    setReasonError('');
  }

  async function verifyLatestState() {
    if (!visit || saving.current) return;
    saving.current = true;
    setBusy(true);
    setDialogError('');
    setFeedback(null);
    try {
      const [fresh] = await Promise.all([
        staffAppointmentsApi.detail(visit.id),
        Promise.resolve(onUpdated()),
      ]);
      setDetailState({ status: 'ready', data: fresh });
      setNowMs(Date.now());
      const expected = needsVerify;
      setNeedsVerify(null);
      if (expected && fresh.status === expected) {
        setConfirmKind(null);
        setCancelReason('');
        setFeedback({ tone: 'success', message: transitionSuccessLabels[expected] });
      } else {
        const msg = 'Đã tải lại dữ liệu mới nhất. Thao tác trước đó chưa được ghi nhận — bạn có thể kiểm tra và thử lại.';
        if (confirmKind) setDialogError(msg);
        else setFeedback({ tone: 'error', message: msg });
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) unauthorized();
      const msg = 'Vẫn chưa kết nối được máy chủ để kiểm tra kết quả. Vui lòng thử tải lại lần nữa.';
      if (confirmKind) setDialogError(msg);
      else setFeedback({ tone: 'error', message: msg });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  async function submitTransition(targetStatus: StaffTransitionStatus, reason?: string, fromDialog = false) {
    if (!visit || saving.current || needsVerify !== null) return;
    if (targetStatus === 'CANCELLED') {
      const trimmed = (reason ?? '').trim();
      if (!trimmed) {
        setReasonError('Vui lòng nhập lý do hủy lịch hẹn.');
        return;
      }
      if (trimmed.length > 500) {
        setReasonError('Lý do hủy không được vượt quá 500 ký tự.');
        return;
      }
    }

    saving.current = true;
    setBusy(true);
    setFeedback(null);
    setDialogError('');
    setReasonError('');

    try {
      const updated = await staffAppointmentsApi.changeStatus(
        visit.id,
        targetStatus,
        targetStatus === 'CANCELLED' ? reason : undefined,
      );
      setDetailState({ status: 'ready', data: updated });
      setNowMs(Date.now());
      setConfirmKind(null);
      setCancelReason('');
      setFeedback({ tone: 'success', message: transitionSuccessLabels[targetStatus] });
      await Promise.resolve(onUpdated());
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        unauthorized();
        return;
      }
      if (cause instanceof ApiError && cause.status === 409) {
        const msg = staffAppointmentErrorMessage(cause, { isAdmin });
        const [fresh] = await Promise.all([
          loadDetail(visit.id, true),
          Promise.resolve(onUpdated()).then(() => null, () => null),
        ]);
        const stillApplicable = fresh ? (() => {
          const nextActions = evaluateAppointmentActions(fresh, Date.now());
          if (targetStatus === 'CANCELLED') return nextActions.canCancel;
          if (targetStatus === 'NO_SHOW') return nextActions.canMarkNoShow;
          if (targetStatus === 'COMPLETED') return nextActions.canComplete;
          return false;
        })() : false;
        if (fromDialog && stillApplicable) {
          setDialogError(msg);
        } else {
          setConfirmKind(null);
          setFeedback({ tone: 'error', message: msg });
        }
        return;
      }
      if (isUncertainWriteError(cause)) {
        // Never replay automatically; reload first so staff knows whether the write took effect.
        const fresh = await loadDetail(visit.id, true);
        void Promise.resolve(onUpdated());
        if (fresh) {
          if (fresh.status === targetStatus) {
            setConfirmKind(null);
            setCancelReason('');
            setFeedback({ tone: 'success', message: transitionSuccessLabels[targetStatus] });
          } else {
            const msg = 'Mất kết nối hoặc quá thời gian phản hồi. Đã tải lại trạng thái mới nhất — bạn có thể kiểm tra và thử lại.';
            if (fromDialog) setDialogError(msg);
            else setFeedback({ tone: 'error', message: msg });
          }
        } else {
          setNeedsVerify(targetStatus);
          const msg = 'Mất kết nối hoặc quá thời gian phản hồi. Vui lòng tải lại dữ liệu để kiểm tra kết quả trước khi thử lại.';
          if (fromDialog) setDialogError(msg);
          else setFeedback({ tone: 'error', message: msg });
        }
        return;
      }

      const msg = staffAppointmentErrorMessage(cause, { isAdmin });
      if (fromDialog) setDialogError(msg);
      else setFeedback({ tone: 'error', message: msg });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function handleConfirmSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmKind) return;
    if (needsVerify !== null) {
      void verifyLatestState();
      return;
    }
    void submitTransition(confirmKind, confirmKind === 'CANCELLED' ? cancelReason : undefined, true);
  }

  const dialogTitle = confirmKind === 'CANCELLED'
    ? 'Xác nhận hủy lịch hẹn?'
    : confirmKind === 'NO_SHOW'
      ? 'Xác nhận khách không đến?'
      : 'Xác nhận hoàn thành lịch hẹn?';

  const detailReady = detailState.status === 'ready' && detail !== null;
  const hasAnyAction = Boolean(
    actions && (
      actions.canCheckIn ||
      actions.canMarkNoShow ||
      actions.canStart ||
      actions.canComplete ||
      actions.canCancel ||
      actions.needsPaymentToStart ||
      actions.pastStartWindow ||
      actions.waitingForStartWindow
    ),
  );

  return (
    <>
      <Drawer
        isOpen={Boolean(item)}
        purpose={confirmKind || busy ? 'required' : 'info'}
        onOpenChange={open => { if (!open && !confirmKind && !saving.current) onClose(); }}
        width={452}
        label={visit ? `Chi tiết lịch hẹn của ${visit.customerName}` : 'Chi tiết lịch hẹn'}
        className="admin-dialog shift-drawer sa-drawer"
      >
        {item && visit && (
          <div ref={drawerBodyRef} className="shift-drawer-content sa-drawer-content">
            <header className="sa-drawer-header">
              <Heading level={2} className="admin-card-title">Chi tiết lịch hẹn</Heading>
              <button type="button" className="sa-icon-btn" aria-label="Đóng chi tiết lịch hẹn" disabled={busy} onClick={onClose}>
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <div className="sa-drawer-hero">
              <span className="sa-avatar" aria-hidden="true">{initialsOf(visit.customerName)}</span>
              <div className="sa-drawer-hero-copy">
                <strong>{visit.customerName}</strong>
                <span><Sparkles size={13} aria-hidden="true" />{visit.serviceName}</span>
              </div>
              <StatusBadge status={visit.status} />
            </div>

            {feedback && (
              <div
                className={`sa-drawer-feedback sa-drawer-feedback-${feedback.tone}`}
                role={feedback.tone === 'error' ? 'alert' : 'status'}
              >
                {feedback.message}
              </div>
            )}

            {detailState.status === 'error' && (
              <div className="sa-drawer-feedback sa-drawer-feedback-error" role="alert">
                <p>{detailState.message}</p>
                <button
                  type="button"
                  className="sa-btn sa-btn-sm"
                  disabled={busy}
                  onClick={() => void loadDetail(item.id)}
                >
                  Thử lại tải chi tiết
                </button>
              </div>
            )}

            <dl className="sa-drawer-facts">
              <div>
                <dt><Hash size={15} aria-hidden="true" />Mã lịch hẹn</dt>
                <dd className="sa-mono">{visit.code}</dd>
              </div>
              <div>
                <dt><ReceiptText size={15} aria-hidden="true" />Đơn hàng</dt>
                <dd className="sa-order-fact">
                  <a href={orderHref(visit.orderId)} className="sa-inline-link">{displayedOrder}</a>
                  <small className="sa-muted">
                    {visit.packageId !== null
                      ? `Gói liệu trình${detail ? ` (${detail.totalSessions} buổi)` : ''}`
                      : 'Dịch vụ lẻ'}
                  </small>
                </dd>
              </div>
              <div>
                <dt><CreditCard size={15} aria-hidden="true" />Thanh toán</dt>
                <dd>
                  <span className={`sa-pay-pill sa-pay-${visit.paymentStatus.toLowerCase()}`}>
                    {staffPaymentStatuses[visit.paymentStatus]}
                  </span>
                </dd>
              </div>
              <div>
                <dt><CalendarDays size={15} aria-hidden="true" />Ngày hẹn</dt>
                <dd>{displayDate(visit.date, true)}</dd>
              </div>
              <div>
                <dt><Clock size={15} aria-hidden="true" />Khung giờ</dt>
                <dd>{visit.starts} – {visit.ends} <span className="sa-muted">({durationMinutes(visit)} phút)</span></dd>
              </div>
              <div>
                <dt><UserRound size={15} aria-hidden="true" />Nhân viên phụ trách</dt>
                <dd>{visit.staffName || staffName || '—'}</dd>
              </div>
              <div>
                <dt><Clock size={15} aria-hidden="true" />Ca làm việc</dt>
                <dd>{shiftHoursLabel(item)}</dd>
              </div>
              <div>
                <dt><Info size={15} aria-hidden="true" />Trạng thái</dt>
                <dd><StatusBadge status={visit.status} /></dd>
              </div>
              <div>
                <dt><FileText size={15} aria-hidden="true" />Ghi chú đặt lịch</dt>
                <dd className={detail?.note?.trim() ? undefined : 'sa-muted'}>
                  {detailState.status === 'loading'
                    ? 'Đang tải…'
                    : detail?.note?.trim()
                      ? detail.note
                      : 'Không có ghi chú'}
                </dd>
              </div>
              {(visit.status === 'CANCELLED' || Boolean(detail?.cancellationReason?.trim())) && (
                <div>
                  <dt><Ban size={15} aria-hidden="true" />Lý do hủy</dt>
                  <dd className={detail?.cancellationReason?.trim() ? undefined : 'sa-muted'}>
                    {detailState.status === 'loading'
                      ? 'Đang tải…'
                      : detail?.cancellationReason?.trim() || '—'}
                  </dd>
                </div>
              )}
            </dl>

            {needsVerify !== null && !confirmKind && (
              <div className="sa-drawer-action-box">
                <button type="button" className="sa-btn sa-btn-primary sa-btn-block" disabled={busy} onClick={() => void verifyLatestState()}>
                  {busy ? 'Đang kiểm tra…' : 'Tải lại dữ liệu để kiểm tra kết quả'}
                </button>
              </div>
            )}

            {detailReady && actions && hasAnyAction && needsVerify === null && (
              <section className="sa-drawer-action-box" aria-label="Thao tác xử lý lịch hẹn">
                {actions.pastStartWindow && (
                  <p className="sa-drawer-status-hint is-warning" role="status">
                    Đã quá giờ hẹn, chưa thể bắt đầu
                  </p>
                )}

                {actions.needsPaymentToStart && (
                  paymentHref ? (
                    <div className="sa-drawer-payment-callout" role="status">
                      <p>Đơn hàng chưa thanh toán nên chưa thể bắt đầu dịch vụ.</p>
                      <a
                        href={visit.orderStatus === 'PENDING' ? paymentHref(visit.orderId) : orderHref(visit.orderId)}
                        className="sa-inline-link"
                      >
                        Đến trang thu tiền đơn {displayedOrder}
                      </a>
                    </div>
                  ) : (
                    <div className="sa-drawer-payment-callout" role="status">
                      <p>Nhân viên cần thu tiền tại quầy trước khi bắt đầu dịch vụ.</p>
                      <a href={orderHref(visit.orderId)} className="sa-inline-link">
                        Xem đơn {displayedOrder}
                      </a>
                    </div>
                  )
                )}

                {actions.waitingForStartWindow && (
                  <p className="sa-drawer-status-hint" role="status">
                    Khách đã tiếp nhận và thanh toán. Nút Bắt đầu sẽ mở từ {visit.starts}.
                  </p>
                )}

                <div className="sa-drawer-actions">
                  {actions.canCheckIn && (
                    <button
                      type="button"
                      className="sa-btn sa-btn-primary"
                      disabled={busy}
                      onClick={() => void submitTransition('CHECKED_IN')}
                    >
                      {busy ? 'Đang xử lý…' : 'Tiếp nhận'}
                    </button>
                  )}

                  {actions.canStart && (
                    <button
                      type="button"
                      className="sa-btn sa-btn-primary"
                      disabled={busy}
                      onClick={() => void submitTransition('IN_SERVICE')}
                    >
                      {busy ? 'Đang xử lý…' : 'Bắt đầu'}
                    </button>
                  )}

                  {actions.canComplete && (
                    <button
                      type="button"
                      className="sa-btn sa-btn-primary"
                      disabled={busy}
                      onClick={() => openConfirm('COMPLETED')}
                    >
                      Hoàn thành
                    </button>
                  )}

                  {actions.canMarkNoShow && (
                    <button
                      type="button"
                      className="sa-btn"
                      disabled={busy}
                      onClick={() => openConfirm('NO_SHOW')}
                    >
                      Khách không đến
                    </button>
                  )}

                  {actions.canCancel && (
                    <button
                      type="button"
                      className="sa-btn sa-btn-danger"
                      disabled={busy}
                      onClick={() => openConfirm('CANCELLED')}
                    >
                      Hủy lịch
                    </button>
                  )}
                </div>
              </section>
            )}

            <div className="sa-drawer-footer">
              <button type="button" className="sa-btn sa-btn-block" disabled={busy} onClick={onClose}>Đóng</button>
            </div>
          </div>
        )}
      </Drawer>

      <WorkspaceDialog
        id="staff-appointment-confirm"
        open={Boolean(item && visit && confirmKind)}
        title={dialogTitle}
        descriptionId="staff-appointment-confirm-desc"
        fallbackFocus={drawerBodyRef.current ? drawerBodyRef : fallbackFocus}
        onClose={closeConfirm}
      >
        {visit && actions && confirmKind && (
          <form className="sa-confirm-form" onSubmit={handleConfirmSubmit} noValidate>
            <p id="staff-appointment-confirm-desc" className="sa-confirm-desc">
              Lịch <strong>{visit.code}</strong> · <strong>{visit.customerName}</strong> ({visit.serviceName}, {displayDate(visit.date)} · {visit.starts} – {visit.ends}).
            </p>

            {(confirmKind === 'CANCELLED' || confirmKind === 'NO_SHOW') && actions.cancelsUnpaidSingleOrder && (
              <p className="sa-confirm-warning" role="note">
                Lưu ý: Đây là đơn dịch vụ lẻ chưa thu tiền (<strong>{displayedOrder}</strong>), nên đơn hàng cũng sẽ bị hủy cùng lịch hẹn này.
              </p>
            )}

            {confirmKind === 'CANCELLED' && (
              <label className="sa-confirm-field">
                <span className="sa-confirm-label">Lý do hủy lịch <span aria-hidden="true">*</span></span>
                <textarea
                  rows={3}
                  maxLength={500}
                  required
                  disabled={busy || needsVerify !== null}
                  value={cancelReason}
                  placeholder="Nhập lý do hủy lịch hẹn (1–500 ký tự)…"
                  aria-invalid={Boolean(reasonError)}
                  aria-describedby={reasonError ? 'staff-cancel-reason-error' : undefined}
                  onChange={event => {
                    setCancelReason(event.target.value);
                    if (reasonError) setReasonError('');
                  }}
                />
                {reasonError && (
                  <span id="staff-cancel-reason-error" className="sa-confirm-error" role="alert">
                    {reasonError}
                  </span>
                )}
              </label>
            )}

            {dialogError && (
              <p className="sa-confirm-error" role="alert">{dialogError}</p>
            )}

            <Stack direction="horizontal" className="admin-dialog-actions sa-confirm-actions">
              <Button
                className="staff-secondary"
                label="Quay lại"
                isDisabled={busy}
                onClick={closeConfirm}
              />
              {needsVerify !== null ? (
                <Button
                  className="staff-primary"
                  variant="primary"
                  type="submit"
                  label="Tải lại dữ liệu"
                  isLoading={busy}
                />
              ) : (
                <Button
                  className={confirmKind === 'CANCELLED' ? 'staff-primary sa-confirm-danger-btn' : 'staff-primary'}
                  variant="primary"
                  type="submit"
                  label={
                    confirmKind === 'CANCELLED'
                      ? 'Xác nhận hủy lịch'
                      : confirmKind === 'NO_SHOW'
                        ? 'Xác nhận không đến'
                        : 'Xác nhận hoàn thành'
                  }
                  isLoading={busy}
                />
              )}
            </Stack>
          </form>
        )}
      </WorkspaceDialog>
    </>
  );
}
