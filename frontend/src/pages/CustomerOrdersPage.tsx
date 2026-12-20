import { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { CustomerAccountLayout } from '../layouts/CustomerAccountLayout';
import type { AccountUser } from '../features/auth/auth.api';
import { formatPrice } from '../features/catalog/format';
import { orderStatusLabels } from '../features/staff-orders/orders';
import { toCustomerOrder, treatmentState } from '../features/customer-orders/model';
import type { CustomerOrder } from '../features/customer-orders/model';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/apiClient';
import { getOrder, listMyOrders, orderErrorMessage } from '../features/staff-orders/orders.api';
import { TreatmentCard } from '../features/customer-orders/TreatmentCard';
import { customerOrderPath, customerOrdersPath, treatmentAnchor } from '../features/customer-orders/routes';
import type { CustomerOrdersRoute } from '../features/customer-orders/routes';
import '../styles/customer-orders.css';

const paymentVariants = { PAID: 'success', PENDING: 'warning', CANCELLED: 'neutral' } as const;
const paymentMessages = {
  PAID: 'Nhân viên đã xác nhận thu tiền tại spa.',
  PENDING: 'Nhân viên chưa xác nhận thanh toán tại spa.',
  CANCELLED: 'Đơn đã hủy.',
};

function PaymentBadge({ status }: { status: CustomerOrder['status'] }) {
  return <Badge className="customer-order-badge" variant={paymentVariants[status]} label={orderStatusLabels[status]} />;
}

function OrderHistory({ orders }: { orders: CustomerOrder[] }) {
  return (
    <section className="customer-order-card customer-order-history" aria-labelledby="customer-order-history">
      <Heading level={2} id="customer-order-history" className="customer-order-history-title">Lịch sử đơn</Heading>
      {orders.length ? (
        <ul className="customer-order-list">
          {orders.map(order => (
            <li key={order.id}>
              <a className="customer-order-row" href={customerOrderPath(order.id)}>
                <span className="customer-order-name">{order.code} · {order.packageName}</span>
                <span className="customer-order-row-price">{formatPrice(order.totalPrice)}</span>
                <PaymentBadge status={order.status} />
              </a>
            </li>
          ))}
        </ul>
      ) : <p className="customer-order-muted">Bạn chưa có đơn mua gói liệu trình.</p>}
    </section>
  );
}

function OrderDetail({ order }: { order: CustomerOrder }) {
  const time = order.minutesPerSession === null ? 'Thời lượng chưa cập nhật' : `${order.minutesPerSession} phút / buổi`;
  const activated = treatmentState(order) !== 'inactive';

  return (
    <section className="customer-order-card customer-order-detail" aria-labelledby="customer-order-package">
      <PaymentBadge status={order.status} />
      <Heading level={2} id="customer-order-package" className="customer-order-card-title">{order.packageName}{order.isPackage ? ` ${order.totalSessions} buổi` : ''}</Heading>
      <p>Số lượng {order.quantity} · {order.totalSessions} buổi · {time}</p>
      <p className="customer-order-total" aria-label={`Tổng giá trị đơn ${formatPrice(order.totalPrice)}`}>{formatPrice(order.totalPrice)}</p>
      <p className="customer-order-feedback" data-status={order.status}>
        {paymentMessages[order.status]}{order.isPackage && activated && ' Gói liệu trình đã được kích hoạt.'}
        {order.isPackage && order.status === 'PAID' && !activated && ' Gói liệu trình chưa được kích hoạt.'}
      </p>
      <div className="customer-order-actions">
        {order.isPackage && (order.status === 'PAID' ? (
          <Button className="spa-button" label="Xem liệu trình" variant="primary" href={`${customerOrdersPath}#${treatmentAnchor(order.id)}`} />
        ) : <Button className="spa-button" label="Xem liệu trình" variant="primary" isDisabled />)}
        <Button className="spa-button customer-order-secondary" label="Về đơn hàng" variant="secondary" href={customerOrdersPath} />
      </div>
    </section>
  );
}

/** QLDA-52: the customer's own orders and package sessions from GET /api/orders/my and /api/orders/:id. */
export default function CustomerOrdersPage({ user, route }: { user: AccountUser; route: CustomerOrdersRoute }) {
  const { unauthorized } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'error'; orders: CustomerOrder[]; error: string }>({ status: 'loading', orders: [], error: '' });
  const list = route.kind === 'list';
  const detailId = route.kind === 'detail' ? route.id : null;

  useEffect(() => {
    let active = true;
    setState({ status: 'loading', orders: [], error: '' });
    const load = detailId ? getOrder(detailId).then(order => [order]) : listMyOrders().then(page => page.orders);
    load.then(orders => { if (active) setState({ status: 'ready', orders: orders.map(toCustomerOrder), error: '' }); }).catch(error => {
      if (!active) return;
      if (error instanceof ApiError && error.status === 401) { unauthorized(); return; }
      // 404 (not found / someone else's order) renders the "not found" card below.
      if (error instanceof ApiError && error.status === 404) setState({ status: 'ready', orders: [], error: '' });
      else setState({ status: 'error', orders: [], error: orderErrorMessage(error) });
    });
    return () => { active = false; };
  }, [detailId, attempt, unauthorized]);

  const orders = state.orders;
  const order = detailId ? orders[0] : undefined;
  const treatments = orders.filter(item => item.isPackage && item.status === 'PAID');
  const title = list ? 'Gói và đơn hàng của tôi' : 'Chi tiết đơn hàng';

  useEffect(() => {
    if (!list || state.status !== 'ready') return;
    const target = document.getElementById(window.location.hash.slice(1));
    if (target?.classList.contains('customer-treatment-card')) target.focus();
  }, [list, state.status]);

  return (
    <CustomerAccountLayout customer={user} section="orders">
        <div className="customer-orders-main">
          <header className={list ? 'customer-orders-heading' : 'customer-orders-heading customer-order-detail-heading'}>
            <Heading level={1} className="customer-orders-title">
              {list ? <><span className="customer-orders-desktop">{title}</span><span className="customer-orders-mobile">Gói của tôi</span></> : title}
            </Heading>
            {list ? (
              <p className="customer-order-muted"><span className="customer-orders-desktop">Theo dõi số buổi và lịch sử đơn mua gói.</span><span className="customer-orders-mobile">Theo dõi liệu trình.</span></p>
            ) : order && <p className="customer-order-muted">Mã đơn {order.code}</p>}
          </header>
          {state.status === 'loading' ? (
            <section className="customer-order-card" aria-busy="true"><p className="customer-order-muted" role="status">Đang tải đơn hàng…</p></section>
          ) : state.status === 'error' ? (
            <section className="customer-order-card" role="alert">
              <p>{state.error}</p>
              <Button className="spa-button customer-order-secondary" label="Thử lại" variant="secondary" onClick={() => setAttempt(value => value + 1)} />
            </section>
          ) : list ? (
            <>
              {treatments.length ? treatments.map(item => <TreatmentCard key={item.id} order={item} />) : (
                <section className="customer-order-card" aria-label="Gói liệu trình">
                  <p className="customer-order-muted">Bạn chưa có gói liệu trình đã thanh toán.</p>
                </section>
              )}
              <OrderHistory orders={orders} />
            </>
          ) : order ? <OrderDetail order={order} /> : (
            <section className="customer-order-card customer-order-detail" aria-label="Đơn hàng không tìm thấy">
              <p>Không tìm thấy đơn hàng.</p>
              <Button className="spa-button customer-order-secondary" label="Về đơn hàng" variant="secondary" href={customerOrdersPath} />
            </section>
          )}
        </div>
    </CustomerAccountLayout>
  );
}
