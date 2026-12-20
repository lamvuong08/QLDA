import { useCallback, useEffect } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Stack } from '@astryxdesign/core/Stack';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { CustomerAccountLayout } from '../layouts/CustomerAccountLayout';
import type { AccountUser } from '../features/auth/auth.api';
import { TreatmentCard } from '../features/customer-orders/TreatmentCard';
import { customerOrderPath, customerOrdersPath, treatmentAnchor } from '../features/customer-orders/routes';
import type { CustomerOrdersRoute } from '../features/customer-orders/routes';
import { OrderFilters, OrderLoadError, OrderLoading, OrderPagination } from '../features/orders/OrderControls';
import { OrderItems } from '../features/orders/OrderItems';
import { displayOrderCode, formatOrderDate, formatOrderPrice } from '../features/orders/orderPresentation';
import { orderIdFromPath, ordersApi, orderStatusLabels, paymentMethodLabels } from '../features/orders/orders.api';
import type { OrderDetail as Order, OrderStatus } from '../features/orders/orders.api';
import { useOrderList } from '../features/orders/useOrderList';
import { useOrderResource } from '../features/orders/useOrderResource';
import '../styles/customer-orders.css';

const paymentVariants = { CONFIRMED: 'success', PENDING: 'warning', CANCELLED: 'neutral' } as const;
const secondaryButton = 'spa-button customer-order-secondary';

function PaymentBadge({ status }: { status: OrderStatus }) {
  return <Badge className="customer-order-badge" variant={paymentVariants[status]} label={orderStatusLabels[status]} />;
}

function OrderHistory() {
  const { state, retry, filters, changeFilters, invalidDates, setPage } = useOrderList('customer');
  return (
    <section className="customer-order-card customer-order-history" aria-labelledby="customer-order-history">
      <Heading level={2} id="customer-order-history" className="customer-order-history-title">Lịch sử đơn</Heading>
      <OrderFilters value={filters} onChange={changeFilters} />
      {invalidDates ? <p role="alert">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>
        : state.status === 'loading' ? <OrderLoading label="Đang tải lịch sử đơn hàng…" />
        : state.status === 'error' ? <OrderLoadError error={state.error} onRetry={retry} buttonClass={secondaryButton} />
        : <>
          {state.data.items.length ? (
            <ul className="customer-order-list">
              {state.data.items.map(order => (
                <li key={order.id}>
                  <a className="customer-order-row" href={customerOrderPath(order.id)}>
                    <Stack className="customer-order-row-identity">
                      <strong className="customer-order-name">{order.items[0]?.name ?? 'Đơn hàng'}</strong>
                      <p className="customer-order-row-meta">
                        {displayOrderCode(order)} <span aria-hidden="true">·</span> <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time>
                      </p>
                    </Stack>
                    <strong className="customer-order-row-price">{formatOrderPrice(order.total)}</strong>
                    <PaymentBadge status={order.status} />
                    <span className="customer-order-row-arrow" aria-hidden="true"><Icon icon={ChevronRight} size="sm" /></span>
                  </a>
                </li>
              ))}
            </ul>
          ) : <p className="customer-order-muted">Không có đơn hàng phù hợp.</p>}
          <OrderPagination {...state.data} onPage={setPage} buttonClass={secondaryButton} label="Trang lịch sử đơn" />
        </>}
    </section>
  );
}

function PurchasedPackages() {
  const { state, retry } = useOrderResource(ordersApi.purchasedPackages);
  const ready = state.status === 'ready';
  useEffect(() => {
    if (!ready) return;
    const target = document.getElementById(window.location.hash.slice(1));
    if (target?.classList.contains('customer-treatment-card')) target.focus();
  }, [ready]);

  if (state.status === 'ready' && state.data.length) {
    return state.data.map(({ item, orderId }) => <TreatmentCard key={item.id} item={item} orderId={orderId} />);
  }
  return (
    <section className="customer-order-card customer-packages-empty" aria-labelledby="customer-packages-title">
      <Heading level={2} id="customer-packages-title" className="customer-order-section-title">Gói liệu trình của tôi</Heading>
      {state.status === 'loading' && <OrderLoading label="Đang tải gói đã mua…" />}
      {state.status === 'error' && <OrderLoadError error={state.error} onRetry={retry} buttonClass={secondaryButton} />}
      {state.status === 'ready' && <p className="customer-order-muted">Bạn chưa có gói liệu trình đã thanh toán.</p>}
    </section>
  );
}

function OrderDetail({ order }: { order: Order }) {
  const firstPackage = order.status === 'CONFIRMED' && order.items.find(item => item.packageId !== null);
  const allServices = order.items.length > 0 && order.items.every(item => item.packageId === null);
  const allPackages = order.items.length > 0 && order.items.every(item => item.packageId !== null);
  const itemsTitle = allServices ? 'Dịch vụ trong đơn' : allPackages ? 'Gói liệu trình trong đơn' : 'Hạng mục trong đơn';
  return (
    <section className="customer-order-card customer-order-detail" aria-labelledby="customer-order-code">
      <header className="customer-order-detail-header">
        <Heading level={2} id="customer-order-code" className="customer-order-card-title">Đơn {displayOrderCode(order)}</Heading>
        <PaymentBadge status={order.status} />
        <p className="customer-order-muted">Ngày tạo <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time></p>
      </header>
      <Stack className="customer-order-detail-grid">
        <section className="customer-order-detail-items" aria-labelledby="customer-order-items-title">
          <Heading level={3} id="customer-order-items-title" className="customer-order-section-title">{itemsTitle}</Heading>
          <OrderItems items={order.items} compact />
          {firstPackage && <Button className={secondaryButton} label="Xem liệu trình"
            href={`${customerOrdersPath}#${treatmentAnchor(firstPackage.id)}`} />}
        </section>
        <section className="customer-order-summary" aria-labelledby="customer-order-summary-title">
          <Heading level={3} id="customer-order-summary-title" className="customer-order-section-title">Tóm tắt thanh toán</Heading>
          <dl className="customer-order-totals">
            <div className="customer-order-summary-total">
              <dt>Tổng tiền</dt><dd>{formatOrderPrice(order.total)}</dd>
            </div>
            {order.payment && <>
              <div><dt>Phương thức</dt><dd>{paymentMethodLabels[order.payment.method]}</dd></div>
              <div><dt>Thời điểm thanh toán</dt><dd><time dateTime={order.payment.paidAt}>{formatOrderDate(order.payment.paidAt)}</time></dd></div>
            </>}
          </dl>
          {order.status === 'PENDING' && <p className="customer-order-muted">Thanh toán tại quầy.</p>}
        </section>
      </Stack>
    </section>
  );
}

function CustomerOrderDetail({ id }: { id: string }) {
  const load = useCallback(async () => ordersApi.detail(orderIdFromPath(id)), [id]);
  const { state, retry } = useOrderResource(load);
  if (state.status === 'ready') return <OrderDetail order={state.data} />;
  return (
    <section className="customer-order-card customer-order-detail" aria-label="Chi tiết đơn hàng">
      {state.status === 'loading' ? <OrderLoading label="Đang tải chi tiết đơn hàng…" />
        : <OrderLoadError error={state.error} onRetry={retry} buttonClass={secondaryButton} />}
    </section>
  );
}

export default function CustomerOrdersPage({ user, route }: { user: AccountUser; route: CustomerOrdersRoute }) {
  return (
    <CustomerAccountLayout customer={user} section="orders">
      <Stack className="customer-orders-main">
        <header className="customer-orders-heading">
          {route.kind === 'detail' && <a className="customer-orders-back" href={customerOrdersPath}>
            <Icon icon={ArrowLeft} size="sm" /> Về lịch sử đơn
          </a>}
          <Heading level={1} className="customer-orders-title">
            {route.kind === 'list'
              ? <><span className="customer-orders-desktop">Gói và đơn hàng của tôi</span><span className="customer-orders-mobile">Gói của tôi</span></>
              : 'Chi tiết đơn hàng'}
          </Heading>
        </header>
        {route.kind === 'list' ? <><PurchasedPackages /><OrderHistory /></> : <CustomerOrderDetail id={route.id} />}
      </Stack>
    </CustomerAccountLayout>
  );
}
