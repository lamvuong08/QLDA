import { useRef, useState } from 'react';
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
import { emailResultLabels, paymentMethodLabels } from '../orders/orders.api';
import type { EmailResult, OrderDetail as Order, PaymentMethod } from '../orders/orders.api';
import { canRecordPayment, createCounterPayment } from './orders';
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
      </dl>
      <OrderItems items={order.items} showTreatmentMeta={showTreatmentMeta} />
      <Stack direction="horizontal" className="staff-total">
        <strong>{order.status === 'CONFIRMED' ? 'Tổng đã thu' : order.status === 'CANCELLED' ? 'Giá trị đơn' : 'Tổng cần thu'}</strong>
        <strong>{formatOrderPrice(order.total)}</strong>
      </Stack>
    </>
  );
}

export function OrderDetail({ order }: { order: Order }) {
  const showSessions = hasConfirmedPackage(order);
  return (
    <section className="staff-panel staff-detail" aria-label="Thông tin đơn hàng">
      <Heading level={2}>Đơn {displayOrderCode(order)}</Heading>
      <OrderFacts order={order} contacts showTreatmentMeta={!showSessions} />
      {showSessions && <OrderTreatmentProgressSection order={order} />}
      <Stack direction="horizontal" className="staff-actions">
        {canRecordPayment(order) && <Button className="staff-primary" variant="primary" label="Xác nhận thu tiền" href={staffOrderPath(order.id, 'thanh-toan')} />}
        {showSessions && <Button className="staff-primary" variant="primary" label="Buổi liệu trình" href={staffSessionOrderPath(order.id)} />}
        <Button className="staff-secondary" label="Về danh sách đơn hàng" href={staffOrdersPath} />
      </Stack>
    </section>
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
        {message && <p className="staff-error" role="status">{message}</p>}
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
