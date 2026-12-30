import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Search } from 'lucide-react';
import { WorkspaceDialog } from '../../components/WorkspaceDialog';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { appointmentStatuses } from '../admin-shifts/appointments';
import type { AppointmentStatus } from '../admin-shifts/appointments';
import { displayDate, spaNow } from '../booking/model';
import { OrderLoadError, OrderLoading, OrderPagination } from '../orders/OrderControls';
import { displayOrderCode, formatOrderDate } from '../orders/orderPresentation';
import { normalizeOrderSearch, ordersApi } from '../orders/orders.api';
import type { OrderDetail, OrderItem } from '../orders/orders.api';
import { useOrderResource } from '../orders/useOrderResource';
import { staffAppointmentsPath } from '../staff-appointments/routes';
import {
  isUncertainWriteError,
  staffAppointmentErrorMessage,
  staffAppointmentsApi,
} from '../staff-appointments/staffAppointments.api';
import type { StaffAppointmentRecord } from '../staff-appointments/staffAppointments.api';
import { OrderStatusBadge } from '../staff-orders/OrderList';
import { staffOrderPath } from '../staff-orders/routes';
import {
  confirmedPackageItems,
  createSessionIdempotencyTracker,
  evaluatePackageSessionActions,
  extractStaffSessionEntries,
  linkedAppointmentRange,
  orderPackageItems,
  packageTreatmentState,
  summarizePackageSessions,
  treatmentStateLabels,
  treatmentStateVariants,
} from './model';
import type { SessionSummary, TreatmentState } from './model';
import { staffSessionOrderPath, staffSessionsPath } from './routes';

export function TreatmentStateBadge({ state }: { state: TreatmentState }) {
  return <Badge variant={treatmentStateVariants[state]} label={treatmentStateLabels[state]} />;
}

function LinkedAppointmentBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span className={`staff-linked-badge staff-linked-status-${status.toLowerCase()}`}>
      {appointmentStatuses[status].label}
    </span>
  );
}

export function CompactSessionProgress({ summaries, emptyLabel = 'Không áp dụng' }: {
  summaries: SessionSummary[]; emptyLabel?: string;
}) {
  if (summaries.length === 0) return <span className="so-na">{emptyLabel}</span>;
  const multi = summaries.length > 1;
  return (
    <div className="staff-session-cell">
      {summaries.map(summary => (
        <div key={summary.itemId} className="staff-session-mini" data-completed={summary.kind === 'progress' && summary.completed ? true : undefined}>
          {multi && <small className="staff-session-item-name">{summary.name}</small>}
          {summary.kind === 'missing' ? (
            <span className="so-na">Chưa có dữ liệu</span>
          ) : (
            <>
              <div className="staff-session-row-top">
                <strong className="staff-session-ratio">{summary.shortLabel}</strong>
                <span className={`staff-session-sub${summary.completed ? ' is-completed' : ''}`}>{summary.subLabel}</span>
              </div>
              <progress
                className={`staff-session-meter${summary.completed ? ' is-completed' : ''}`}
                max={summary.total}
                value={summary.meterValue}
                aria-label={`Tiến độ ${summary.name}: đã dùng ${summary.used} trên ${summary.total} buổi (${summary.subLabel})`}
              />
            </>
          )}
        </div>
      ))}
    </div>
  );
}

export function OrderTreatmentProgressSection({ order }: { order: OrderDetail }) {
  const packages = confirmedPackageItems(order);
  if (packages.length === 0) return null;

  return (
    <section className="staff-treatment-block" aria-labelledby="staff-order-treatment-heading">
      <div className="staff-treatment-header">
        <Heading level={3} id="staff-order-treatment-heading">Tiến độ liệu trình</Heading>
      </div>
      <div className="staff-treatment-cards">
        {packages.map(item => {
          const state = packageTreatmentState(item, order.status);
          const summary = summarizePackageSessions(item);
          return (
            <article key={item.id} className="staff-treatment-card" aria-label={`Tiến độ ${item.name}`}>
              <div className="staff-treatment-card-head">
                <strong>{item.name}</strong>
                <TreatmentStateBadge state={state} />
              </div>
              {summary.kind === 'progress' ? (
                <progress
                  className="staff-session-progress"
                  max={summary.total}
                  value={summary.meterValue}
                  aria-label={`Số buổi đã dùng của ${item.name}: ${summary.used} trên ${summary.total} buổi`}
                />
              ) : (
                <p className="staff-session-muted">Chưa có dữ liệu theo dõi số buổi từ máy chủ.</p>
              )}
              <dl className="staff-facts staff-treatment-facts">
                <div><dt>Tổng số buổi</dt><dd>{item.totalSessions} buổi</dd></div>
                {summary.kind === 'progress' && (
                  <>
                    <div><dt>Đã dùng</dt><dd>{summary.used} buổi</dd></div>
                    <div><dt>Đã đặt</dt><dd>{summary.booked} buổi</dd></div>
                    <div><dt>Còn có thể đặt</dt><dd>{summary.remaining} buổi</dd></div>
                  </>
                )}
                <div>
                  <dt>Ngày kích hoạt</dt>
                  <dd>{item.activatedAt ? <time dateTime={item.activatedAt}>{formatOrderDate(item.activatedAt)}</time> : '—'}</dd>
                </div>
                <div>
                  <dt>Ngày hết hạn</dt>
                  <dd>{item.expiresAt ? <time dateTime={item.expiresAt}>{formatOrderDate(item.expiresAt)}</time> : '—'}</dd>
                </div>
                <div><dt>Tình trạng gói</dt><dd>{treatmentStateLabels[state]}</dd></div>
              </dl>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function StaffSessionList() {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const term = normalizeOrderSearch(query);

  useEffect(() => {
    if (term === search) return;
    const timer = window.setTimeout(() => {
      setSearch(term);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [term, search]);

  const load = useCallback((_: () => boolean, signal: AbortSignal) =>
    ordersApi.list('staff', { page, status: 'CONFIRMED', search }, signal),
  [page, search]);
  const { state, retry } = useOrderResource(load);

  return (
    <>
      <p className="staff-session-lead">Theo dõi số buổi và tình trạng các gói liệu trình thuộc đơn hàng đã thanh toán.</p>
      <Stack direction="horizontal" className="staff-toolbar">
        <label className="staff-search">
          <span className="admin-sr-only">Tìm buổi liệu trình theo mã đơn, tên khách, email hoặc số điện thoại</span>
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            placeholder="Mã đơn, tên khách, email hoặc SĐT"
            maxLength={100}
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </label>
      </Stack>

      {term !== search || state.status === 'loading' ? (
        <section className="staff-panel"><OrderLoading label="Đang tải buổi liệu trình…" /></section>
      ) : state.status === 'error' ? (
        <section className="staff-panel"><OrderLoadError error={state.error} onRetry={retry} buttonClass="staff-secondary" /></section>
      ) : (() => {
        const entries = extractStaffSessionEntries(state.data.items);
        const totalPages = Math.max(1, Math.ceil(state.data.total / state.data.limit));
        return (
          <>
            <section className="staff-panel staff-order-table" aria-label="Danh sách buổi liệu trình">
              <p className="staff-list-count" role="status">
                {state.data.total === 0
                  ? '0 đơn đã thanh toán'
                  : `Trang ${state.data.page}/${totalPages} · ${entries.length} hạng mục gói trên trang này (trong ${state.data.total} đơn đã thanh toán)`}
              </p>
              {entries.length > 0 ? (
                <table className="admin-table staff-session-table" role="table" aria-label="Buổi liệu trình">
                  <thead role="rowgroup"><tr role="row">
                    <th role="columnheader" scope="col">Mã đơn</th>
                    <th role="columnheader" scope="col">Khách hàng</th>
                    <th role="columnheader" scope="col">Gói liệu trình</th>
                    <th role="columnheader" scope="col">Số buổi</th>
                    <th role="columnheader" scope="col">Còn có thể đặt</th>
                    <th role="columnheader" scope="col">Tình trạng gói</th>
                    <th role="columnheader" scope="col">Thao tác</th>
                  </tr></thead>
                  <tbody role="rowgroup">
                    {entries.map(({ order, item, state: pkgState, summary }) => {
                      const code = displayOrderCode(order);
                      return (
                        <tr key={`${order.id}-${item.id}`} role="row">
                          <td role="cell" data-label="Mã đơn"><strong>{code}</strong></td>
                          <td role="cell" data-label="Khách hàng">
                            <div className="staff-session-customer">
                              <span>{order.customer.name}</span>
                              <small>{order.customer.phone ?? order.customer.email}</small>
                            </div>
                          </td>
                          <td role="cell" data-label="Gói liệu trình">
                            <div className="staff-session-pkg">
                              <strong>{item.name}</strong>
                              <small>{item.totalSessions} buổi · {item.minutes} phút/buổi</small>
                            </div>
                          </td>
                          <td role="cell" data-label="Số buổi"><CompactSessionProgress summaries={[summary]} /></td>
                          <td role="cell" data-label="Còn có thể đặt">
                            {summary.kind === 'progress'
                              ? <span>{summary.remaining} buổi <small className="staff-session-muted">(đã đặt {summary.booked})</small></span>
                              : <span className="staff-session-muted">Chưa có dữ liệu</span>}
                          </td>
                          <td role="cell" data-label="Tình trạng gói"><TreatmentStateBadge state={pkgState} /></td>
                          <td role="cell" data-label="Thao tác">
                            <Stack direction="horizontal" className="staff-row-actions">
                              <a href={staffSessionOrderPath(order.id)} aria-label={`Xem buổi liệu trình đơn ${code} của ${order.customer.name}`}>
                                Chi tiết buổi
                              </a>
                              <a href={staffOrderPath(order.id)} aria-label={`Xem đơn hàng ${code}`}>
                                Đơn hàng
                              </a>
                            </Stack>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : state.data.total === 0 ? (
                <p className="staff-empty" role="status">
                  {search ? 'Không tìm thấy đơn đã thanh toán phù hợp.' : 'Chưa có đơn hàng đã thanh toán.'}
                </p>
              ) : (
                <p className="staff-empty" role="status">
                  Trang này không có hạng mục gói liệu trình (các đơn trên trang là dịch vụ lẻ). Hãy chuyển trang bên dưới để xem thêm.
                </p>
              )}
            </section>
            <OrderPagination {...state.data} onPage={setPage} buttonClass="staff-secondary" label="Trang buổi liệu trình" />
          </>
        );
      })()}
    </>
  );
}

type LinkedAppointmentsState =
  | { status: 'loading' }
  | { status: 'ready'; items: StaffAppointmentRecord[] }
  | { status: 'error'; message: string };

type SessionDialogTarget =
  | { kind: 'start'; key: string }
  | { kind: 'complete'; visit: StaffAppointmentRecord };

function PackageSessionCard({
  order,
  item,
  linkedState,
  range,
  onRetryLinked,
  onReloadOrderAndVisits,
}: {
  order: OrderDetail;
  item: OrderItem;
  linkedState: LinkedAppointmentsState;
  range: { from: string; to: string };
  onRetryLinked: () => void;
  onReloadOrderAndVisits: () => Promise<{ order: OrderDetail; visits: StaffAppointmentRecord[] } | null>;
}) {
  const { unauthorized } = useAuth();
  const cardRef = useRef<HTMLElement | null>(null);
  const saving = useRef(false);
  const [keyTracker] = useState(() => createSessionIdempotencyTracker());

  const [dialog, setDialog] = useState<SessionDialogTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const summary = summarizePackageSessions(item);
  const actions = evaluatePackageSessionActions({
    orderStatus: order.status,
    item,
    appointments: linkedState.status === 'ready' ? linkedState.items : [],
    linkedReady: linkedState.status === 'ready',
  });
  const pkgState = actions.state;

  function openStartDialog() {
    if (saving.current || busy) return;
    const key = keyTracker.open(item.id);
    setFeedback(null);
    setDialogError('');
    setNeedsVerify(false);
    setDialog({ kind: 'start', key });
  }

  function openCompleteDialog(visit: StaffAppointmentRecord) {
    if (saving.current || busy) return;
    setFeedback(null);
    setDialogError('');
    setNeedsVerify(false);
    setDialog({ kind: 'complete', visit });
  }

  function closeDialog() {
    if (saving.current || busy) return;
    if (!needsVerify && dialog?.kind === 'start') {
      keyTracker.clear();
    }
    setDialog(null);
    setDialogError('');
    setNeedsVerify(false);
  }

  async function verifyAfterUncertainWrite() {
    if (!dialog || saving.current) return;
    saving.current = true;
    setBusy(true);
    setDialogError('');
    try {
      const fresh = await onReloadOrderAndVisits();
      if (!fresh) {
        setDialogError('Vẫn chưa kết nối được máy chủ để kiểm tra kết quả. Vui lòng thử tải lại lần nữa.');
        return;
      }
      setNeedsVerify(false);
      if (dialog.kind === 'complete') {
        const latestVisit = fresh.visits.find(v => v.id === dialog.visit.id);
        if (latestVisit?.status === 'COMPLETED') {
          setDialog(null);
          setFeedback({ tone: 'success', message: 'Buổi liệu trình đã được ghi nhận hoàn thành trên máy chủ.' });
          return;
        }
      } else {
        const expectedCode = `LH-G-${dialog.key.toLowerCase()}`;
        if (fresh.visits.some(v => v.code.toLowerCase() === expectedCode)) {
          keyTracker.clear();
          setDialog(null);
          setFeedback({ tone: 'success', message: 'Buổi liệu trình đã được bắt đầu trên máy chủ.' });
          return;
        }
      }
      setDialogError('Đã tải lại dữ liệu mới nhất. Yêu cầu trước đó chưa được ghi nhận — bạn có thể bấm xác nhận để thử lại.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  async function submitDialog() {
    if (!dialog || saving.current) return;
    if (needsVerify) {
      await verifyAfterUncertainWrite();
      return;
    }

    saving.current = true;
    setBusy(true);
    setDialogError('');
    setFeedback(null);

    try {
      if (dialog.kind === 'start') {
        const key = keyTracker.current(item.id);
        await staffAppointmentsApi.startSession(order.id, item.id, key);
        await onReloadOrderAndVisits();
        keyTracker.clear();
        setDialog(null);
        setFeedback({ tone: 'success', message: 'Đã bắt đầu buổi liệu trình cho khách đến trực tiếp.' });
      } else {
        await staffAppointmentsApi.completeSession(order.id, dialog.visit.id);
        await onReloadOrderAndVisits();
        setDialog(null);
        setFeedback({ tone: 'success', message: 'Đã xác nhận hoàn thành buổi liệu trình.' });
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        unauthorized();
        return;
      }
      if (cause instanceof ApiError && cause.status === 409) {
        const msg = staffAppointmentErrorMessage(cause);
        if (cause.code === 'IDEMPOTENCY_KEY_CONFLICT') {
          keyTracker.clear();
        }
        const fresh = await onReloadOrderAndVisits();
        const refreshedItem = fresh?.order.items.find(entry => entry.id === item.id) ?? item;
        const nextActions = evaluatePackageSessionActions({
          orderStatus: fresh?.order.status ?? order.status,
          item: refreshedItem,
          appointments: fresh?.visits ?? (linkedState.status === 'ready' ? linkedState.items : []),
          linkedReady: true,
        });
        const stillEligible = dialog.kind === 'start'
          ? nextActions.canStartDirectSession && cause.code !== 'IDEMPOTENCY_KEY_CONFLICT'
          : nextActions.inServiceVisits.some(v => v.id === dialog.visit.id);
        if (stillEligible) {
          setDialogError(msg);
        } else {
          setDialog(null);
          setFeedback({ tone: 'error', message: msg });
        }
        return;
      }
      if (isUncertainWriteError(cause)) {
        // Never replay automatically; reload order + linked visits first while keeping the same Idempotency-Key.
        const fresh = await onReloadOrderAndVisits();
        if (fresh) {
          if (dialog.kind === 'complete') {
            const latestVisit = fresh.visits.find(v => v.id === dialog.visit.id);
            if (latestVisit?.status === 'COMPLETED') {
              setDialog(null);
              setFeedback({ tone: 'success', message: 'Buổi liệu trình đã được ghi nhận hoàn thành.' });
              return;
            }
          } else {
            const expectedCode = `LH-G-${dialog.key.toLowerCase()}`;
            if (fresh.visits.some(v => v.code.toLowerCase() === expectedCode)) {
              keyTracker.clear();
              setDialog(null);
              setFeedback({ tone: 'success', message: 'Buổi liệu trình đã được bắt đầu.' });
              return;
            }
          }
          setDialogError('Mất kết nối hoặc quá thời gian phản hồi. Đã tải lại dữ liệu mới nhất — bạn có thể bấm xác nhận để thử lại.');
        } else {
          setNeedsVerify(true);
          setDialogError('Mất kết nối hoặc quá thời gian phản hồi. Vui lòng bấm "Tải lại dữ liệu" để kiểm tra kết quả trước khi thử lại.');
        }
        return;
      }

      setDialogError(staffAppointmentErrorMessage(cause));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const dialogId = `staff-session-dialog-${item.id}`;
  const dialogDescId = `${dialogId}-desc`;

  return (
    <>
      <article ref={cardRef} className="staff-panel staff-detail staff-session-card" aria-labelledby={`session-pkg-${item.id}`}>
        <div className="staff-session-card-head">
          <div>
            <p className="staff-session-order-line">
              <strong>{displayOrderCode(order)}</strong> <span aria-hidden="true">·</span> <strong>{order.customer.name}</strong>
            </p>
            <p className="staff-session-muted">
              {order.customer.email}{order.customer.phone ? ` · ${order.customer.phone}` : ''}
            </p>
          </div>
          <TreatmentStateBadge state={pkgState} />
        </div>

        <div className="staff-session-pkg-heading">
          <Heading level={2} id={`session-pkg-${item.id}`}>{item.name}</Heading>
          <p className="staff-session-muted">
            {item.serviceName ? `Dịch vụ ${item.serviceName} · ` : ''}{item.totalSessions} buổi · {item.minutes} phút/buổi
          </p>
        </div>

        {feedback && (
          <p
            className={feedback.tone === 'error' ? 'staff-session-alert' : 'staff-activation'}
            role={feedback.tone === 'error' ? 'alert' : 'status'}
          >
            {feedback.message}
          </p>
        )}

        {summary.kind === 'progress' ? (
          <div className="staff-session-highlight">
            <p className="staff-session-headline">
              {summary.detailLabel} buổi <span aria-hidden="true">·</span> Còn có thể đặt {summary.remaining} buổi
            </p>
            <progress
              className="staff-session-progress"
              max={summary.total}
              value={summary.meterValue}
              aria-label={`Tiến độ ${item.name}: đã dùng ${summary.used} trên ${summary.total} buổi`}
            />
            <dl className="staff-facts staff-treatment-facts">
              <div><dt>Tổng số buổi</dt><dd>{summary.total} buổi</dd></div>
              <div><dt>Đã dùng</dt><dd>{summary.used} buổi</dd></div>
              <div><dt>Đã đặt</dt><dd>{summary.booked} buổi</dd></div>
              <div><dt>Còn có thể đặt</dt><dd>{summary.remaining} buổi</dd></div>
              <div><dt>Tình trạng gói</dt><dd>{treatmentStateLabels[pkgState]}</dd></div>
              {item.activatedAt && (
                <div><dt>Ngày kích hoạt</dt><dd><time dateTime={item.activatedAt}>{formatOrderDate(item.activatedAt)}</time></dd></div>
              )}
              {item.expiresAt && (
                <div><dt>Ngày hết hạn</dt><dd><time dateTime={item.expiresAt}>{formatOrderDate(item.expiresAt)}</time></dd></div>
              )}
            </dl>
          </div>
        ) : (
          <div className="staff-session-highlight">
            <p className="staff-session-muted" role="status">Chưa có dữ liệu theo dõi số buổi từ máy chủ.</p>
            <dl className="staff-facts staff-treatment-facts">
              <div><dt>Tổng số buổi</dt><dd>{item.totalSessions} buổi</dd></div>
              <div><dt>Tình trạng gói</dt><dd>{treatmentStateLabels[pkgState]}</dd></div>
            </dl>
          </div>
        )}

        <section className="staff-linked-appointments" aria-labelledby={`linked-appointments-${item.id}`}>
          <div className="staff-linked-head">
            <Heading level={3} id={`linked-appointments-${item.id}`} className="staff-linked-title">Lịch hẹn liên kết</Heading>
            <small className="staff-session-muted">
              Chỉ gồm lịch do nhân viên đang đăng nhập phụ trách từ {displayDate(range.from)} đến {displayDate(range.to)} (±15 ngày).
            </small>
          </div>

          {linkedState.status === 'loading' ? (
            <p className="staff-session-muted" role="status">Đang tải lịch hẹn liên kết…</p>
          ) : linkedState.status === 'error' ? (
            <div className="staff-linked-error" role="alert">
              <p>{linkedState.message}</p>
              <Button className="staff-secondary" label="Thử lại" onClick={onRetryLinked} />
            </div>
          ) : actions.linkedVisits.length === 0 ? (
            <p className="staff-session-muted" role="status">
              Chưa có lịch hẹn liên kết nào do bạn phụ trách trong khoảng 15 ngày trước đến 15 ngày sau hôm nay.
            </p>
          ) : (
            <ul className="staff-linked-list" aria-label={`Lịch hẹn liên kết của ${item.name}`}>
              {actions.linkedVisits.map(visit => (
                <li key={visit.id} className="staff-linked-item">
                  <div className="staff-linked-main">
                    <div className="staff-linked-top">
                      <strong>{displayDate(visit.date, true)}</strong>
                      {visit.date === actions.today && <em className="staff-linked-today">Hôm nay</em>}
                      <span>{visit.starts} – {visit.ends}</span>
                    </div>
                    <small className="staff-session-muted">Mã lịch: {visit.code}</small>
                  </div>
                  <div className="staff-linked-side">
                    <LinkedAppointmentBadge status={visit.status} />
                    {visit.status === 'IN_SERVICE' && (
                      <Button
                        className="staff-primary"
                        variant="primary"
                        label="Hoàn thành buổi"
                        isDisabled={busy}
                        onClick={() => openCompleteDialog(visit)}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {linkedState.status === 'ready' && (
          <div className="staff-session-confirm-box">
            {actions.hasTodayScheduled ? (
              <p className="staff-payment-note" role="status">
                Hôm nay khách đã có lịch hẹn liên kết ở trạng thái chờ phục vụ. Vui lòng tiếp nhận và bắt đầu tại{' '}
                <a href={staffAppointmentsPath} className="staff-inline-anchor">trang Lịch hẹn</a> để không bị trừ hai buổi.
              </p>
            ) : actions.canStartDirectSession ? (
              <Button
                className="staff-primary"
                variant="primary"
                label="Bắt đầu buổi cho khách đến trực tiếp"
                isDisabled={busy}
                onClick={openStartDialog}
              />
            ) : actions.inServiceVisits.length > 0 ? (
              <p className="staff-session-api-note" role="status">
                Đang có buổi liệu trình đang thực hiện. Bấm “Hoàn thành buổi” ở danh sách trên sau khi phục vụ xong.
              </p>
            ) : null}
          </div>
        )}
      </article>

      <WorkspaceDialog
        id={dialogId}
        open={Boolean(dialog)}
        title={dialog?.kind === 'start' ? 'Bắt đầu buổi cho khách đến trực tiếp?' : 'Xác nhận hoàn thành buổi liệu trình?'}
        descriptionId={dialogDescId}
        fallbackFocus={cardRef}
        onClose={closeDialog}
      >
        {dialog && (
          <div className="staff-dialog-body">
            <p id={dialogDescId}>
              {dialog.kind === 'start' ? (
                <>
                  Bắt đầu ngay 1 buổi của gói <strong>{item.name}</strong> ({item.minutes} phút) cho khách{' '}
                  <strong>{order.customer.name}</strong> thuộc đơn <strong>{displayOrderCode(order)}</strong>. Buổi chỉ bắt đầu được khi toàn bộ thời lượng nằm trong ca làm hiện tại của bạn.
                </>
              ) : (
                <>
                  Xác nhận hoàn thành buổi liệu trình lúc <strong>{dialog.visit.starts} – {dialog.visit.ends}</strong> ({displayDate(dialog.visit.date)}) của gói{' '}
                  <strong>{item.name}</strong> cho khách <strong>{order.customer.name}</strong>.
                </>
              )}
            </p>
            {dialogError && <p className="staff-error" role="alert">{dialogError}</p>}
            <Stack direction="horizontal" className="staff-actions staff-dialog-actions">
              <Button className="staff-secondary" label="Quay lại" isDisabled={busy} onClick={closeDialog} />
              <Button
                className="staff-primary"
                variant="primary"
                label={
                  needsVerify
                    ? 'Tải lại dữ liệu'
                    : dialog.kind === 'start'
                      ? 'Xác nhận bắt đầu buổi'
                      : 'Hoàn thành buổi'
                }
                isLoading={busy}
                onClick={() => void submitDialog()}
              />
            </Stack>
          </div>
        )}
      </WorkspaceDialog>
    </>
  );
}

export function StaffSessionOrderDetail({ order: original }: { order: OrderDetail }) {
  const { unauthorized } = useAuth();
  const [freshOrder, setFreshOrder] = useState<OrderDetail>();
  const [linkedAttempt, setLinkedAttempt] = useState(0);
  const [linkedState, setLinkedState] = useState<LinkedAppointmentsState>({ status: 'loading' });

  useEffect(() => {
    setFreshOrder(undefined);
  }, [original]);

  const order = freshOrder ?? original;
  const code = displayOrderCode(order);
  const today = spaNow().date;
  const range = linkedAppointmentRange(today);

  useEffect(() => {
    if (order.status !== 'CONFIRMED') return;
    const controller = new AbortController();
    setLinkedState({ status: 'loading' });
    staffAppointmentsApi.list(range.from, range.to, { orderId: order.id, signal: controller.signal }).then(items => {
      if (!controller.signal.aborted) {
        setLinkedState({ status: 'ready', items });
      }
    }).catch(cause => {
      if (controller.signal.aborted) return;
      if (cause instanceof ApiError && cause.status === 401) unauthorized();
      setLinkedState({ status: 'error', message: staffAppointmentErrorMessage(cause) });
    });
    return () => controller.abort();
  }, [order.id, order.status, range.from, range.to, linkedAttempt, unauthorized]);

  const reloadOrderAndVisits = useCallback(async () => {
    const currentRange = linkedAppointmentRange(spaNow().date);
    try {
      const [nextOrder, nextVisits] = await Promise.all([
        ordersApi.detail(order.id),
        staffAppointmentsApi.list(currentRange.from, currentRange.to, { orderId: order.id }),
      ]);
      setFreshOrder(nextOrder);
      setLinkedState({ status: 'ready', items: nextVisits });
      return { order: nextOrder, visits: nextVisits };
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) unauthorized();
      return null;
    }
  }, [order.id, unauthorized]);

  if (order.status !== 'CONFIRMED') {
    const allPackages = orderPackageItems(order);
    return (
      <section className="staff-panel staff-detail" aria-label="Trạng thái đơn hàng">
        <Heading level={2}>Đơn {code} chưa thanh toán</Heading>
        <OrderStatusBadge status={order.status} />
        <p>
          {order.status === 'PENDING'
            ? 'Đơn hàng đang chờ thanh toán nên gói liệu trình chưa được kích hoạt và chưa thể theo dõi buổi liệu trình.'
            : 'Đơn hàng đã hủy nên không có buổi liệu trình hoạt động.'}
        </p>
        {allPackages.length > 0 && (
          <p className="staff-session-muted">Gói trong đơn: {allPackages.map(item => item.name).join(', ')}</p>
        )}
        <Stack direction="horizontal" className="staff-actions">
          {order.status === 'PENDING' && (
            <Button className="staff-primary" variant="primary" label="Xác nhận thu tiền" href={staffOrderPath(order.id, 'thanh-toan')} />
          )}
          <Button className="staff-secondary" label="Xem chi tiết đơn hàng" href={staffOrderPath(order.id)} />
          <Button className="staff-secondary" label="Về danh sách buổi liệu trình" href={staffSessionsPath} />
        </Stack>
      </section>
    );
  }

  const packages = confirmedPackageItems(order);
  if (packages.length === 0) {
    return (
      <section className="staff-panel staff-detail" aria-label="Đơn không có gói liệu trình">
        <Heading level={2}>Đơn {code}</Heading>
        <p role="status">Đơn hàng này không có hạng mục gói liệu trình (chỉ gồm dịch vụ lẻ).</p>
        <Stack direction="horizontal" className="staff-actions">
          <Button className="staff-secondary" label="Xem chi tiết đơn hàng" href={staffOrderPath(order.id)} />
          <Button className="staff-secondary" label="Về danh sách buổi liệu trình" href={staffSessionsPath} />
        </Stack>
      </section>
    );
  }

  return (
    <Stack className="staff-session-detail-stack">
      <p className="staff-session-lead">Chỉ cập nhật khi buổi liệu trình thực tế đã bắt đầu hoặc hoàn thành tại quầy.</p>
      {packages.map(item => (
        <PackageSessionCard
          key={item.id}
          order={order}
          item={item}
          linkedState={linkedState}
          range={range}
          onRetryLinked={() => setLinkedAttempt(v => v + 1)}
          onReloadOrderAndVisits={reloadOrderAndVisits}
        />
      ))}
      <Stack direction="horizontal" className="staff-actions">
        <Button className="staff-secondary" label="Xem chi tiết đơn hàng" href={staffOrderPath(order.id)} />
        <Button className="staff-secondary" label="Về danh sách buổi liệu trình" href={staffSessionsPath} />
      </Stack>
    </Stack>
  );
}
