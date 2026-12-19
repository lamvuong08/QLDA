import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import type { AccountUser } from '../features/auth/auth.api';
import { CreateOrder } from '../features/staff-orders/CreateOrder';
import { counterCustomers, readOrders } from '../features/staff-orders/mockOrders';
import { OrderDetail, OrderResult, RecordOrderPayment } from '../features/staff-orders/OrderDetails';
import { OrderList } from '../features/staff-orders/OrderList';
import { staffOrdersPath } from '../features/staff-orders/routes';
import type { StaffOrdersRoute } from '../features/staff-orders/routes';
import { StaffLayout } from '../layouts/StaffLayout';

const titles: Record<StaffOrdersRoute['kind'], string> = {
  list: 'Đơn hàng', create: 'Lập đơn bán gói', detail: 'Chi tiết đơn hàng',
  'thanh-toan': 'Xác nhận thanh toán tại quầy', 'ket-qua': 'Kết quả bán gói',
};

function loadOrders(staffId: number) {
  try { return readOrders(staffId); } catch { return null; }
}

export default function StaffOrdersPage({ route, user }: { route: StaffOrdersRoute; user: AccountUser }) {
  const [orders, setOrders] = useState(() => loadOrders(user.user_id));
  useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (event.persisted) setOrders(loadOrders(user.user_id));
    }
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, [user.user_id]);

  const order = 'id' in route ? orders?.find(item => item.id === route.id) : undefined;
  const customer = counterCustomers.find(item => item.id === order?.customerId);
  let content;
  if (!orders) {
    content = <section className="staff-panel staff-detail">
      <Heading level={2}>Chưa đọc được dữ liệu đơn hàng minh họa</Heading>
      <p>Hãy kiểm tra quyền lưu dữ liệu của trình duyệt và thử lại.</p>
      <Button className="staff-secondary" label="Thử lại" onClick={() => setOrders(loadOrders(user.user_id))} />
    </section>;
  } else if (route.kind === 'list') content = <OrderList orders={orders} customers={counterCustomers} />;
  else if (route.kind === 'create') content = <CreateOrder staffId={user.user_id} />;
  else if (!order || !customer) content = <section className="staff-panel staff-detail">
    <Heading level={2}>Không tìm thấy đơn hàng</Heading>
    <p>Kiểm tra mã đơn hoặc chọn đơn từ danh sách.</p>
    <Button className="staff-secondary" label="Về danh sách đơn hàng" href={staffOrdersPath} />
  </section>;
  else if (route.kind === 'thanh-toan') content = <RecordOrderPayment order={order} customer={customer} staffId={user.user_id} />;
  else if (route.kind === 'ket-qua') content = <OrderResult order={order} customer={customer} />;
  else content = <OrderDetail order={order} customer={customer} />;

  return (
    <StaffLayout title={titles[route.kind]} staffName={user.ho_ten} activeItem="orders">
      {route.kind !== 'list' && <nav className="staff-breadcrumb" aria-label="Đường dẫn trang">
        <a href={staffOrdersPath}>Đơn hàng</a><span aria-hidden="true">/</span><span aria-current="page">{titles[route.kind]}</span>
      </nav>}
      <p className="staff-demo">Dữ liệu minh họa. Thao tác chỉ được lưu trong tab hiện tại.</p>
      {content}
    </StaffLayout>
  );
}
