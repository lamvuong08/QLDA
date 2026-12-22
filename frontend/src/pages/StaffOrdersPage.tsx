import { useCallback, useState } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import type { AccountUser } from '../features/auth/auth.api';
import { OrderLoadError, OrderLoading } from '../features/orders/OrderControls';
import { orderIdFromPath, ordersApi } from '../features/orders/orders.api';
import type { EmailResult, OrderDetail as Order } from '../features/orders/orders.api';
import { useOrderResource } from '../features/orders/useOrderResource';
import { CreateOrder } from '../features/staff-orders/CreateOrder';
import { OrderDetail, OrderResult, RecordOrderPayment } from '../features/staff-orders/OrderDetails';
import { OrderList } from '../features/staff-orders/OrderList';
import { staffOrderPath, staffOrdersPath } from '../features/staff-orders/routes';
import type { StaffOrdersRoute } from '../features/staff-orders/routes';
import { StaffLayout } from '../layouts/StaffLayout';

const titles: Record<StaffOrdersRoute['kind'], string> = {
  list: 'Đơn hàng', create: 'Lập đơn bán gói', detail: 'Chi tiết đơn hàng',
  'thanh-toan': 'Xác nhận thanh toán tại quầy', 'ket-qua': 'Kết quả bán gói',
};

export default function StaffOrdersPage({ route, user }: { route: StaffOrdersRoute; user: AccountUser }) {
  const [receipt, setReceipt] = useState<{ order: Order; email?: EmailResult }>();
  const id = 'id' in route ? route.id : undefined;
  const load = useCallback(async () => ordersApi.detail(orderIdFromPath(id ?? '')), [id]);
  const { state, retry } = useOrderResource(id === undefined || receipt ? null : load);
  const kind = receipt ? 'ket-qua' : route.kind;
  const title = titles[kind];

  function showReceipt(order: Order, email?: EmailResult) {
    window.history.replaceState(null, '', staffOrderPath(order.id, 'ket-qua'));
    setReceipt({ order, email });
  }

  let content;
  if (receipt) content = <OrderResult order={receipt.order} email={receipt.email} />;
  else if (kind === 'list') content = <OrderList />;
  else if (kind === 'create') content = <CreateOrder />;
  else if (state.status === 'loading') content = <section className="staff-panel staff-detail"><OrderLoading label="Đang tải đơn hàng…" /></section>;
  else if (state.status === 'error') content = <section className="staff-panel staff-detail">
    <Heading level={2}>Chưa thể mở đơn hàng</Heading>
    <OrderLoadError error={state.error} onRetry={retry} buttonClass="staff-secondary" />
  </section>;
  else if (kind === 'thanh-toan') content = <RecordOrderPayment order={state.data} onPaid={showReceipt} />;
  else if (kind === 'ket-qua') content = <OrderResult order={state.data} />;
  else content = <OrderDetail order={state.data} />;

  return (
    <StaffLayout title={title} staffName={user.ho_ten} activeItem="orders">
      {kind !== 'list' && <nav className="staff-breadcrumb" aria-label="Đường dẫn trang">
        <a href={staffOrdersPath}>Đơn hàng</a><span aria-hidden="true">/</span><span aria-current="page">{title}</span>
      </nav>}
      {content}
    </StaffLayout>
  );
}
