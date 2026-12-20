import { useCallback, useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import type { AccountUser } from '../features/auth/auth.api';
import { ForbiddenPage } from '../features/auth/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/apiClient';
import { CreateOrder } from '../features/staff-orders/CreateOrder';
import { OrderDetail, OrderResult, RecordOrderPayment } from '../features/staff-orders/OrderDetails';
import { OrderList } from '../features/staff-orders/OrderList';
import { getOrder, orderErrorMessage } from '../features/staff-orders/orders.api';
import type { CounterOrder, EmailStatus } from '../features/staff-orders/orders';
import { staffOrdersPath } from '../features/staff-orders/routes';
import type { StaffOrdersRoute } from '../features/staff-orders/routes';
import { StaffLayout } from '../layouts/StaffLayout';

const titles: Record<StaffOrdersRoute['kind'], string> = {
  list: 'Đơn hàng', create: 'Lập đơn bán gói', detail: 'Chi tiết đơn hàng',
  'thanh-toan': 'Xác nhận thanh toán tại quầy', 'ket-qua': 'Kết quả bán gói',
};
const emailStatuses: EmailStatus[] = ['SENT', 'FAILED', 'DISABLED', 'NOT_APPLICABLE'];

/** QLDA-52: counter orders on the real order API (QLDA-20/21/51/52). Rendered only for STAFF. */
export default function StaffOrdersPage({ route, user }: { route: StaffOrdersRoute; user: AccountUser }) {
  const { unauthorized, restore } = useAuth();
  const [forbidden, setForbidden] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'missing' | 'error'; order: CounterOrder | null; error: string }>({ status: 'loading', order: null, error: '' });
  const id = 'id' in route ? route.id : null;

  /** 401 → login again; 403 (role changed) → forbidden page. Returns true when handled. */
  const handleAuthError = useCallback((error: unknown) => {
    if (!(error instanceof ApiError)) return false;
    if (error.status === 401) { unauthorized(); return true; }
    if (error.status === 403 && !error.code.startsWith('CSRF_')) { setForbidden(true); void restore({ background: true }); return true; }
    return false;
  }, [unauthorized, restore]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setState({ status: 'loading', order: null, error: '' });
    getOrder(id).then(order => { if (active) setState({ status: 'ready', order, error: '' }); }).catch(error => {
      if (!active || handleAuthError(error)) return;
      setState({ status: error instanceof ApiError && error.status === 404 ? 'missing' : 'error', order: null, error: orderErrorMessage(error) });
    });
    return () => { active = false; };
  }, [id, attempt, handleAuthError]);

  if (forbidden) return <ForbiddenPage role={user.role} />;
  const requestedEmail = new URLSearchParams(window.location.search).get('email');
  const emailStatus = emailStatuses.find(value => value === requestedEmail);

  let content;
  if (route.kind === 'list') content = <OrderList onUnauthorized={handleAuthError} />;
  else if (route.kind === 'create') content = <CreateOrder onUnauthorized={handleAuthError} />;
  else if (state.status === 'loading') content = <section className="staff-panel staff-detail" aria-busy="true"><p role="status">Đang tải đơn hàng…</p></section>;
  else if (state.status === 'error') content = <section className="staff-panel staff-detail" role="alert">
    <Heading level={2}>Chưa tải được đơn hàng</Heading>
    <p>{state.error}</p>
    <Button className="staff-secondary" label="Thử lại" onClick={() => setAttempt(value => value + 1)} />
  </section>;
  else if (!state.order) content = <section className="staff-panel staff-detail">
    <Heading level={2}>Không tìm thấy đơn hàng</Heading>
    <p>Kiểm tra mã đơn hoặc chọn đơn từ danh sách.</p>
    <Button className="staff-secondary" label="Về danh sách đơn hàng" href={staffOrdersPath} />
  </section>;
  else if (route.kind === 'thanh-toan') content = <RecordOrderPayment order={state.order} onUnauthorized={handleAuthError} />;
  else if (route.kind === 'ket-qua') content = <OrderResult order={state.order} emailStatus={emailStatus} />;
  else content = <OrderDetail order={state.order} />;

  return (
    <StaffLayout title={titles[route.kind]} staffName={user.ho_ten} activeItem="orders">
      {route.kind !== 'list' && <nav className="staff-breadcrumb" aria-label="Đường dẫn trang">
        <a href={staffOrdersPath}>Đơn hàng</a><span aria-hidden="true">/</span><span aria-current="page">{titles[route.kind]}</span>
      </nav>}
      {content}
    </StaffLayout>
  );
}
