import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { CheckCircle2 } from 'lucide-react';
import { WorkspaceDialog } from '../../components/WorkspaceDialog';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { OrderItems } from '../orders/OrderItems';
import { displayOrderCode, formatOrderDate, formatOrderPrice, orderErrorMessage } from '../orders/orderPresentation';
import { emailResultLabels, ordersApi, paymentMethodLabels } from '../orders/orders.api';
import type { EmailResult, OrderDetail as Order, PaymentMethod } from '../orders/orders.api';
import { isUncertainWriteError } from '../staff-appointments/staffAppointments.api';
import { canCancelPackageOrder, cancelOrderErrorMessage, canRecordPayment, createCounterPayment } from './orders';
import { OrderStatusBadge } from './OrderList';
import { OrderTreatmentProgressSection } from '../staff-sessions/SessionComponents';
import { hasConfirmedPackage } from '../staff-sessions/model';
import { staffSessionOrderPath } from '../staff-sessions/routes';
import { createStaffOrderPath, staffOrderPath, staffOrdersPath } from './routes';

function OrderFacts({ order, contacts = false, showTreatmentMeta = true }: {
  order: Order; contacts?: boolean; showTreatmentMeta?: boolean;
}) {
  return (
    <>
      <dl className="staff-facts">
        <div><dt>Mã đơn hàng</dt><dd>{displayOrderCode(order)}</dd></div>
        <div><dt>Khách hàng</dt><dd>{order.customer.name}</dd></div>
        {contacts && <><div><dt>Email</dt><dd>{order.customer.email}</dd></div><div><dt>Số điện thoại</dt><dd>{order.customer.phone ?? '—'}</dd></div></>}
        <div><dt>Thời điểm lập đơn</dt><dd><time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time></dd></div>
        <div><dt>Trạng thái thanh toán</dt><dd><OrderStatusBadge status={order.status} /></dd></div>
        {order.payment && <>
          <div><dt>Phương thức thanh toán</dt><dd>{paymentMethodLabels[order.payment.method]}</dd></div>
          <div><dt>Thời điểm ghi nhận</dt><dd><time dateTime={order.payment.paidAt}>{formatOrderDate(order.payment.paidAt)}</time></dd></div>
        </>}
        {order.status === 'CANCELLED' && order.cancellationReason && (
          <div><dt>Lý do hủy</dt><dd>{order.cancellationReason}</dd></div>
        )}
      </dl>
      <OrderItems items={order.items} showTreatmentMeta={showTreatmentMeta} />
      <Stack direction="horizontal" className="staff-total">
        <strong>{order.status === 'CONFIRMED' ? 'Tổng đã thu' : order.status === 'CANCELLED' ? 'Giá trị đơn' : 'Tổng cần thu'}</strong>
        <strong>{formatOrderPrice(order.total)}</strong>
      </Stack>
    </>
  );
}

const defaultPaymentHref = (orderId: number) => staffOrderPath(orderId, 'thanh-toan');
const defaultSessionHref = (orderId: number) => staffSessionOrderPath(orderId);

export function OrderDetail({
  order: original,
  readOnly = false,
  hideHeading = false,
  listHref = staffOrdersPath,
  paymentHref = defaultPaymentHref,
  sessionHref = defaultSessionHref,
  appointmentsHref = null,
  onClose,
  onOrderUpdated,
  onDialogOpenChange,
}: {
  order: Order;
  readOnly?: boolean;
  hideHeading?: boolean;
  listHref?: string;
  paymentHref?: ((orderId: number) => string) | null;
  sessionHref?: ((orderId: number) => string) | null;
  appointmentsHref?: string | null;
  onClose?: () => void;
  onOrderUpdated?: (order: Order) => void;
  onDialogOpenChange?: (open: boolean) => void;
}) {
  const { user, unauthorized } = useAuth();
  const cancelTriggerRef = useRef<HTMLButtonElement>(null);
  const saving = useRef(false);

  const [reloadedOrder, setReloadedOrder] = useState<Order>();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [needsVerify, setNeedsVerify] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    setReloadedOrder(undefined);
    setFeedback(null);
    setCancelOpen(false);
    setReason('');
    setReasonError('');
    setDialogError('');
    setNeedsVerify(false);
  }, [original]);

  useEffect(() => {
    onDialogOpenChange?.(cancelOpen || pending);
  }, [cancelOpen, pending, onDialogOpenChange]);

  const order = reloadedOrder ?? original;
  const showSessions = hasConfirmedPackage(order);
  const canPay = !readOnly && paymentHref !== null && (!user || user.role === 'STAFF') && canRecordPayment(order);
  const canCancel = canCancelPackageOrder(order, { readOnly, role: user?.role });
  const showSingleServiceCancelHint = Boolean(
    appointmentsHref
    && !readOnly
    && order.status === 'PENDING'
    && order.payment === null
    && order.items.some(item => item.packageId === null),
  );

  function openCancelDialog() {
    if (saving.current || pending) return;
    setFeedback(null);
    setReason('');
    setReasonError('');
    setDialogError('');
    setNeedsVerify(false);
    setCancelOpen(true);
  }

  function closeCancelDialog() {
    if (saving.current || pending) return;
    setCancelOpen(false);
    setReasonError('');
    setDialogError('');
    setNeedsVerify(false);
  }

  async function reloadLatestOrder() {
    try {
      const fresh = await ordersApi.detail(order.id);
      setReloadedOrder(fresh);
      onOrderUpdated?.(fresh);
      return fresh;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) unauthorized();
      return null;
    }
  }

  async function submitCancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;

    if (needsVerify) {
      saving.current = true;
      setPending(true);
      setDialogError('');
      try {
        const fresh = await reloadLatestOrder();
        if (!fresh) {
          setDialogError('Vẫn chưa kết nối được máy chủ để kiểm tra trạng thái đơn. Vui lòng thử tải lại lần nữa.');
          return;
        }
        setNeedsVerify(false);
        if (fresh.status === 'CANCELLED') {
          setCancelOpen(false);
          setReason('');
          setFeedback({ tone: 'success', message: 'Đơn hàng đã được hủy trên máy chủ.' });
        } else if (!canCancelPackageOrder(fresh, { readOnly, role: user?.role })) {
          setCancelOpen(false);
          setFeedback({ tone: 'error', message: 'Trạng thái đơn hàng đã thay đổi nên không còn hủy được.' });
        } else {
          setDialogError('Đã tải lại đơn hàng. Yêu cầu hủy trước đó chưa được ghi nhận — bạn có thể xác nhận hủy lại.');
        }
      } finally {
        saving.current = false;
        setPending(false);
      }
      return;
    }

    if (!canCancel) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonError('Vui lòng nhập lý do hủy đơn hàng.');
      return;
    }
    if (trimmed.length > 500) {
      setReasonError('Lý do hủy không được vượt quá 500 ký tự.');
      return;
    }

    saving.current = true;
    setPending(true);
    setReasonError('');
    setDialogError('');
    setFeedback(null);

    try {
      const cancelled = await ordersApi.cancel(order.id, trimmed);
      const fresh = await ordersApi.detail(order.id).catch(() => cancelled);
      setReloadedOrder(fresh);
      onOrderUpdated?.(fresh);
      setCancelOpen(false);
      setReason('');
      setFeedback({ tone: 'success', message: 'Đã hủy đơn gói chờ thanh toán.' });
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        unauthorized();
        return;
      }
      if (cause instanceof ApiError && cause.status === 409) {
        const msg = cancelOrderErrorMessage(cause);
        const fresh = await reloadLatestOrder();
        if (fresh && canCancelPackageOrder(fresh, { readOnly, role: user?.role })) {
          setDialogError(msg);
        } else {
          setCancelOpen(false);
          setFeedback({ tone: 'error', message: msg });
        }
        return;
      }
      if (isUncertainWriteError(cause)) {
        // Never replay automatically; reload order detail first.
        const fresh = await reloadLatestOrder();
        if (fresh) {
          if (fresh.status === 'CANCELLED') {
            setCancelOpen(false);
            setReason('');
            setFeedback({ tone: 'success', message: 'Đơn hàng đã được hủy.' });
          } else if (!canCancelPackageOrder(fresh, { readOnly, role: user?.role })) {
            setCancelOpen(false);
            setFeedback({ tone: 'error', message: 'Trạng thái đơn hàng đã thay đổi trên máy chủ.' });
          } else {
            setDialogError('Mất kết nối hoặc quá thời gian phản hồi. Đã tải lại đơn hàng — bạn có thể kiểm tra và thử lại.');
          }
        } else {
          setNeedsVerify(true);
          setDialogError('Mất kết nối hoặc quá thời gian phản hồi. Vui lòng bấm "Tải lại đơn hàng" để kiểm tra kết quả trước khi thử lại.');
        }
        return;
      }

      setDialogError(cancelOrderErrorMessage(cause));
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <section className={onClose ? 'staff-detail staff-drawer-order-detail' : 'staff-panel staff-detail'} aria-label="Thông tin đơn hàng">
        {!hideHeading && <Heading level={2}>Đơn {displayOrderCode(order)}</Heading>}
        {feedback && (
          <p
            className={feedback.tone === 'error' ? 'staff-session-alert' : 'staff-activation'}
            role={feedback.tone === 'error' ? 'alert' : 'status'}
          >
            {feedback.message}
          </p>
        )}
        <OrderFacts order={order} contacts showTreatmentMeta={!showSessions} />
        {showSessions && <OrderTreatmentProgressSection order={order} />}
        {showSingleServiceCancelHint && (
          <p className="staff-payment-note" role="note">
            Đơn dịch vụ lẻ được hủy cùng lịch hẹn tại{' '}
            <a href={appointmentsHref!} className="staff-inline-anchor">trang Lịch hẹn</a>.
          </p>
        )}
        <Stack direction="horizontal" className="staff-actions">
          {canPay && <Button className="staff-primary" variant="primary" label="Xác nhận thu tiền" href={paymentHref!(order.id)} />}
          {showSessions && !readOnly && sessionHref !== null && (
            <Button className="staff-primary" variant="primary" label="Buổi liệu trình" href={sessionHref(order.id)} />
          )}
          {canCancel && (
            <Button
              ref={cancelTriggerRef}
              className="staff-secondary staff-danger-outline"
              label="Hủy đơn"
              isDisabled={pending}
              onClick={openCancelDialog}
            />
          )}
          {!readOnly && (
            onClose
              ? <Button className="staff-secondary" label="Đóng" isDisabled={pending} onClick={onClose} />
              : <Button className="staff-secondary" label="Về danh sách đơn hàng" href={listHref} />
          )}
        </Stack>
      </section>

      <WorkspaceDialog
        id="staff-order-cancel-confirm"
        open={cancelOpen}
        title="Xác nhận hủy đơn gói?"
        descriptionId="staff-order-cancel-description"
        fallbackFocus={cancelTriggerRef}
        onClose={closeCancelDialog}
      >
        <form className="staff-dialog-body" onSubmit={submitCancel} noValidate>
          <p id="staff-order-cancel-description">
            Hủy đơn <strong>{displayOrderCode(order)}</strong> của khách <strong>{order.customer.name}</strong> ({order.items.map(item => item.name).join(', ')} ·{' '}
            <strong className="staff-price">{formatOrderPrice(order.total)}</strong>).
          </p>

          <label className="staff-field">
            <span>Lý do hủy đơn <span aria-hidden="true">*</span></span>
            <textarea
              className="staff-textarea"
              rows={3}
              maxLength={500}
              required
              disabled={pending || needsVerify}
              value={reason}
              placeholder="Nhập lý do hủy đơn (1–500 ký tự)…"
              aria-invalid={Boolean(reasonError)}
              aria-describedby={reasonError ? 'staff-order-cancel-reason-error' : undefined}
              onChange={event => {
                setReason(event.target.value);
                if (reasonError) setReasonError('');
              }}
            />
            {reasonError && (
              <span id="staff-order-cancel-reason-error" className="staff-error" role="alert">
                {reasonError}
              </span>
            )}
          </label>

          {dialogError && <p className="staff-error" role="alert">{dialogError}</p>}

          <Stack direction="horizontal" className="staff-actions staff-dialog-actions">
            <Button className="staff-secondary" label="Quay lại" isDisabled={pending} onClick={closeCancelDialog} />
            <Button
              className={needsVerify ? 'staff-primary' : 'staff-primary staff-danger-solid'}
              variant="primary"
              type="submit"
              label={needsVerify ? 'Tải lại đơn hàng' : 'Xác nhận hủy đơn'}
              isLoading={pending}
            />
          </Stack>
        </form>
      </WorkspaceDialog>
    </>
  );
}

export function RecordOrderPayment({ order: original, onPaid }: { order: Order; onPaid: (order: Order, email?: EmailResult) => void }) {
  const { unauthorized } = useAuth();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const saving = useRef(false);
  const [flow] = useState(createCounterPayment);
  const [checkedOrder, setCheckedOrder] = useState<Order>();
  const [method, setMethod] = useState<PaymentMethod | ''>('');
  const [methodError, setMethodError] = useState(false);
  const [message, setMessage] = useState('');
  const [needsCheck, setNeedsCheck] = useState(false);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const order = checkedOrder ?? original;

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || needsCheck || !canRecordPayment(order)) return;
    if (!method) {
      setMethodError(true);
      event.currentTarget.querySelector<HTMLInputElement>('input[name="payment"]')?.focus();
      return;
    }
    setMessage('');
    setOpen(true);
  }

  async function submit() {
    if (saving.current || !method || !canRecordPayment(order)) return;
    saving.current = true;
    setPending(true);
    setMessage('');
    try {
      const result = needsCheck ? await flow.check(order.id) : await flow.submit(order, method);
      switch (result.kind) {
        case 'paid':
          onPaid(result.order, result.order.emailResult);
          break;
        case 'checked':
          setCheckedOrder(result.order);
          setNeedsCheck(false);
          if (result.order.status === 'CONFIRMED') onPaid(result.order);
          else if (canRecordPayment(result.order)) setMessage('Đã kiểm tra lại. Đơn vẫn đang chờ thanh toán.');
          break;
        case 'rejected':
        case 'unverified':
          if (result.error instanceof ApiError && result.error.status === 401) unauthorized();
          setNeedsCheck(result.kind === 'unverified');
          setMessage(result.kind === 'unverified'
            ? 'Chưa xác định được kết quả thanh toán. Hãy kiểm tra lại đơn trước khi gửi lần nữa.'
            : orderErrorMessage(result.error));
          break;
      }
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  if (!canRecordPayment(order)) {
    return <section className="staff-panel staff-detail">
      <Heading level={2}>Đơn {displayOrderCode(order)}</Heading>
      <OrderStatusBadge status={order.status} />
      <p>Chỉ có thể ghi nhận thanh toán cho đơn đang chờ.</p>
      <Button className="staff-secondary" label="Về chi tiết đơn hàng" href={staffOrderPath(order.id)} />
    </section>;
  }

  return (
    <>
      <Stack className="staff-form-grid">
        <section className="staff-panel staff-detail" aria-label="Thông tin cần đối chiếu">
          <Heading level={2}>Đơn {displayOrderCode(order)}</Heading>
          <OrderFacts order={order} />
        </section>
        <form className="staff-panel staff-summary" onSubmit={review} noValidate>
          <Heading level={2}>Phương thức thanh toán</Heading>
          <p className="staff-payment-note">Chỉ xác nhận khi đã nhận đủ tiền từ khách hàng tại quầy.</p>
          <fieldset className="staff-choices" disabled={pending || needsCheck} aria-describedby={methodError ? 'staff-payment-error' : undefined}>
            <legend className="admin-sr-only">Chọn phương thức thanh toán tại quầy</legend>
            {Object.entries(paymentMethodLabels).map(([value, label]) => (
              <label className="staff-choice" key={value}>
                <input type="radio" name="payment" value={value} checked={value === method} aria-invalid={methodError}
                  onChange={() => { setMethod(value as PaymentMethod); setMethodError(false); }} />
                <strong>{label}</strong>
              </label>
            ))}
          </fieldset>
          {methodError && <p className="staff-error" id="staff-payment-error" role="alert">Vui lòng chọn phương thức thanh toán.</p>}
          <Stack direction="horizontal" className="staff-actions">
            {needsCheck
              ? <Button className="staff-primary" variant="primary" label="Kiểm tra trạng thái đơn" onClick={() => setOpen(true)} />
              : <Button ref={triggerRef} className="staff-primary" variant="primary" type="submit" label="Xác nhận đã thu tiền" isDisabled={pending} />}
            <Button className="staff-secondary" href={staffOrderPath(order.id)} label="Quay lại chi tiết đơn" />
          </Stack>
        </form>
      </Stack>
      <WorkspaceDialog id="staff-payment-confirm" open={open} title={needsCheck ? 'Kiểm tra thanh toán' : 'Xác nhận đã thu tiền?'}
        descriptionId="staff-payment-description" fallbackFocus={triggerRef} onClose={() => { if (!saving.current) setOpen(false); }}>
        <p id="staff-payment-description">Đơn <strong>{displayOrderCode(order)}</strong> · <strong className="staff-price">{formatOrderPrice(order.total)}</strong>
          {method && ` · ${paymentMethodLabels[method]}`}
        </p>
        {message && <p className="staff-error" role="alert">{message}</p>}
        <Stack direction="horizontal" className="staff-actions">
          <Button className="staff-secondary" label="Quay lại" isDisabled={pending} onClick={() => setOpen(false)} />
          <Button className="staff-primary" label={needsCheck ? 'Kiểm tra trạng thái đơn' : 'Xác nhận thu tiền'}
            variant="primary" isLoading={pending} onClick={() => void submit()} />
        </Stack>
      </WorkspaceDialog>
    </>
  );
}

export function OrderResult({ order, email }: { order: Order; email?: EmailResult }) {
  if (order.status !== 'CONFIRMED') return <section className="staff-panel staff-detail">
    <Heading level={2}>Chưa có kết quả thanh toán</Heading>
    <OrderStatusBadge status={order.status} />
    <Button className="staff-secondary" label="Về chi tiết đơn hàng" href={staffOrderPath(order.id)} />
  </section>;

  return <section className="staff-panel staff-detail staff-result" aria-label="Kết quả giao dịch">
    <Stack direction="horizontal" className="staff-result-banner">
      <CheckCircle2 size={32} aria-hidden="true" />
      <Heading level={2}>Đã ghi nhận thanh toán</Heading>
    </Stack>
    {email && <p role="status">{emailResultLabels[email]}</p>}
    <OrderFacts order={order} />
    <Stack direction="horizontal" className="staff-actions">
      <Button className="staff-primary" variant="primary" label="Lập đơn tiếp theo" href={createStaffOrderPath} />
      <Button className="staff-secondary" label="Về danh sách đơn hàng" href={staffOrdersPath} />
    </Stack>
  </section>;
}
