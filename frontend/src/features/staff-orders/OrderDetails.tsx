import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { CheckCircle2 } from 'lucide-react';
import { WorkspaceDialog } from '../../components/WorkspaceDialog';
import { formatPrice } from '../catalog/format';
import { confirmCounterPayment, orderErrorMessage } from './orders.api';
import { emailStatusMessages, paymentMethodLabels } from './orders';
import type { CounterOrder, EmailStatus, PaymentMethod } from './orders';
import { OrderStatusBadge } from './OrderList';
import { createStaffOrderPath, staffOrderPath, staffOrdersPath } from './routes';

const paymentMethods: PaymentMethod[] = ['CASH', 'TRANSFER'];
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
type OrderViewProps = { order: CounterOrder };

function OrderFacts({ order, contacts = false }: OrderViewProps & { contacts?: boolean }) {
  const { customer, item } = order;
  return (
    <>
      <dl className="staff-facts">
        <div><dt>Mã đơn hàng</dt><dd>{order.code}</dd></div>
        <div><dt>Khách hàng</dt><dd>{customer.fullName}</dd></div>
        {contacts && <><div><dt>Email</dt><dd>{customer.email}</dd></div><div><dt>Số điện thoại</dt><dd>{customer.phone || '—'}</dd></div></>}
        <div><dt>{item.isPackage ? 'Gói liệu trình' : 'Dịch vụ lẻ'}</dt><dd>{item.name}</dd></div>
        <div><dt>Số buổi</dt><dd>{item.sessions} buổi × {item.minutesPerSession} phút</dd></div>
        {item.isPackage && order.status === 'PAID' && <div><dt>Đã dùng / đã đặt / còn lại</dt><dd>{item.usedSessions} / {item.bookedSessions} / {item.remainingSessions} buổi</dd></div>}
        {item.expiresAt && <div><dt>Hạn sử dụng</dt><dd><time dateTime={item.expiresAt}>{dateTime.format(new Date(item.expiresAt))}</time></dd></div>}
        <div><dt>Thời điểm lập đơn</dt><dd><time dateTime={order.createdAt}>{dateTime.format(new Date(order.createdAt))}</time></dd></div>
        <div><dt>Trạng thái thanh toán</dt><dd><OrderStatusBadge status={order.status} /></dd></div>
        {order.payment && <div><dt>Phương thức thanh toán</dt><dd>{paymentMethodLabels[order.payment.method]}</dd></div>}
        {order.payment && <div><dt>Thời điểm ghi nhận</dt><dd><time dateTime={order.payment.recordedAt}>{dateTime.format(new Date(order.payment.recordedAt))}</time></dd></div>}
      </dl>
      <div className="staff-total">
        <span>{order.status === 'PAID' ? 'Tổng đã thu' : order.status === 'CANCELLED' ? 'Giá trị đơn' : 'Tổng cần thu'}</span>
        <strong>{formatPrice(order.totalValue)}</strong>
      </div>
    </>
  );
}

export function OrderDetail({ order }: OrderViewProps) {
  return (
    <section className="staff-panel staff-detail" aria-label="Thông tin đơn hàng">
      <Heading level={2}>Đơn {order.code}</Heading>
      <OrderFacts order={order} contacts />
      {order.status === 'PAID' && order.item.isPackage && <p className="staff-activation">Gói liệu trình đã được kích hoạt.</p>}
      <div className="staff-actions">
        {order.status === 'PENDING' && <Button className="staff-primary" variant="primary" label="Xác nhận thu tiền" href={staffOrderPath(order.id, 'thanh-toan')} />}
        <Button className="staff-secondary" label="Về danh sách đơn hàng" href={staffOrdersPath} />
      </div>
    </section>
  );
}

export function RecordOrderPayment({ order, onUnauthorized }: OrderViewProps & { onUnauthorized: (error: unknown) => boolean }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const saving = useRef(false);
  const [method, setMethod] = useState<PaymentMethod | ''>('');
  const [methodError, setMethodError] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (order.status !== 'PENDING') return;
    if (!method) {
      setMethodError(true);
      event.currentTarget.querySelector<HTMLInputElement>('input[name="payment"]')?.focus();
      return;
    }
    setSaveError('');
    setOpen(true);
  }

  async function confirm() {
    if (saving.current || order.status !== 'PENDING' || !method) return;
    saving.current = true;
    setPending(true);
    try {
      const paid = await confirmCounterPayment(order.id, method);
      // The email outcome is only known from this response; carry it to the result page.
      window.location.replace(`${staffOrderPath(order.id, 'ket-qua')}?email=${paid.emailStatus ?? 'NOT_APPLICABLE'}`);
    } catch (error) {
      saving.current = false;
      setPending(false);
      if (!onUnauthorized(error)) setSaveError(orderErrorMessage(error));
    }
  }

  if (order.status !== 'PENDING') {
    return <section className="staff-panel staff-detail">
      <Heading level={2}>Đơn {order.code}</Heading>
      <OrderStatusBadge status={order.status} />
      <p>Chỉ có thể ghi nhận thanh toán cho đơn đang chờ.</p>
      <Button className="staff-secondary" label="Về chi tiết đơn hàng" href={staffOrderPath(order.id)} />
    </section>;
  }

  return (
    <>
      <div className="staff-form-grid">
        <section className="staff-panel staff-detail" aria-label="Thông tin cần đối chiếu">
          <Heading level={2}>Đơn {order.code}</Heading>
          <OrderFacts order={order} />
        </section>
        <form className="staff-panel staff-summary" onSubmit={review} noValidate>
          <Heading level={2}>Phương thức thanh toán</Heading>
          <p className="staff-payment-note">Chỉ xác nhận khi đã nhận đủ tiền từ khách hàng tại quầy.</p>
          <fieldset className="staff-choices" aria-describedby={methodError ? 'staff-payment-error' : undefined}>
            <legend className="admin-sr-only">Chọn phương thức thanh toán tại quầy</legend>
            {paymentMethods.map(item => (
              <label className="staff-choice" key={item}>
                <input type="radio" name="payment" value={item} checked={item === method} aria-invalid={methodError}
                  onChange={() => { setMethod(item); setMethodError(false); }} />
                <strong>{paymentMethodLabels[item]}</strong>
              </label>
            ))}
          </fieldset>
          {methodError && <p className="staff-error" id="staff-payment-error" role="alert">Vui lòng chọn phương thức thanh toán.</p>}
          <div className="staff-actions">
            <Button ref={triggerRef} className="staff-primary" variant="primary" type="submit" label="Xác nhận đã thu tiền" />
            <Button className="staff-secondary" href={staffOrderPath(order.id)} label="Quay lại chi tiết đơn" />
          </div>
        </form>
      </div>
      <WorkspaceDialog id="staff-payment-confirm" open={open} title="Xác nhận đã thu tiền?" descriptionId="staff-payment-description"
        fallbackFocus={triggerRef} onClose={() => { if (!saving.current) setOpen(false); }}>
        <p id="staff-payment-description">Bạn xác nhận đã nhận đủ <strong className="staff-price">{formatPrice(order.totalValue)}</strong> cho đơn <strong>{order.code}</strong>{method && ` bằng ${paymentMethodLabels[method].toLocaleLowerCase('vi')}`}.</p>
        {saveError && <p className="staff-error" role="alert">{saveError}</p>}
        <div className="staff-actions">
          <Button className="staff-secondary" label="Quay lại" isDisabled={pending} onClick={() => setOpen(false)} />
          <Button className="staff-primary" label={pending ? 'Đang ghi nhận…' : 'Xác nhận thu tiền'} variant="primary" isDisabled={pending} onClick={confirm} />
        </div>
      </WorkspaceDialog>
    </>
  );
}

export function OrderResult({ order, emailStatus }: OrderViewProps & { emailStatus?: EmailStatus }) {
  if (order.status !== 'PAID') return <section className="staff-panel staff-detail">
    <Heading level={2}>Chưa có kết quả thanh toán</Heading>
    <OrderStatusBadge status={order.status} />
    <Button className="staff-secondary" label="Về chi tiết đơn hàng" href={staffOrderPath(order.id)} />
  </section>;

  return <section className="staff-panel staff-detail staff-result" aria-label="Kết quả giao dịch">
    <div className="staff-result-banner">
      <CheckCircle2 size={32} aria-hidden="true" />
      <div><Heading level={2}>Đã ghi nhận thanh toán</Heading><p>{order.item.isPackage ? 'Gói liệu trình đã được kích hoạt.' : 'Đơn dịch vụ lẻ đã thanh toán.'}</p></div>
    </div>
    {emailStatus && emailStatusMessages[emailStatus] && <p className={emailStatus === 'SENT' ? 'staff-activation' : 'staff-payment-note'} role="status">{emailStatusMessages[emailStatus]}</p>}
    <OrderFacts order={order} />
    <div className="staff-actions">
      <Button className="staff-primary" variant="primary" label="Lập đơn tiếp theo" href={createStaffOrderPath} />
      <Button className="staff-secondary" label="Về danh sách đơn hàng" href={staffOrdersPath} />
    </div>
  </section>;
}
