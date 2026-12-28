import { useCallback } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import type { AccountUser } from '../features/auth/auth.api';
import { OrderLoadError, OrderLoading } from '../features/orders/OrderControls';
import { orderIdFromPath, ordersApi } from '../features/orders/orders.api';
import { useOrderResource } from '../features/orders/useOrderResource';
import { StaffSessionList, StaffSessionOrderDetail } from '../features/staff-sessions/SessionComponents';
import { staffSessionsPath } from '../features/staff-sessions/routes';
import type { StaffSessionsRoute } from '../features/staff-sessions/routes';
import { StaffLayout } from '../layouts/StaffLayout';
import { ApiError } from '../services/apiClient';

export default function StaffSessionsPage({ route, user }: { route: StaffSessionsRoute; user: AccountUser }) {
  const id = route.kind === 'detail' ? route.id : undefined;
  const load = useCallback(async () => ordersApi.detail(orderIdFromPath(id ?? '')), [id]);
  const { state, retry } = useOrderResource(id === undefined ? null : load);
  const title = route.kind === 'list' ? 'Buổi liệu trình' : 'Chi tiết buổi liệu trình';

  let content;
  if (route.kind === 'list') {
    content = <StaffSessionList />;
  } else if (state.status === 'loading') {
    content = <section className="staff-panel staff-detail"><OrderLoading label="Đang tải buổi liệu trình…" /></section>;
  } else if (state.status === 'error') {
    const notFound = state.error instanceof ApiError && state.error.status === 404;
    content = notFound ? (
      <section className="staff-panel staff-detail" aria-label="Không tìm thấy đơn hàng">
        <Heading level={2}>Không tìm thấy đơn hàng</Heading>
        <p role="alert">Đơn hàng không tồn tại hoặc bạn không có quyền xem thông tin buổi liệu trình này.</p>
        <Stack direction="horizontal" className="staff-actions">
          <Button className="staff-secondary" label="Về danh sách buổi liệu trình" href={staffSessionsPath} />
        </Stack>
      </section>
    ) : (
      <section className="staff-panel staff-detail">
        <Heading level={2}>Chưa thể mở buổi liệu trình</Heading>
        <OrderLoadError error={state.error} onRetry={retry} buttonClass="staff-secondary" />
      </section>
    );
  } else {
    content = <StaffSessionOrderDetail order={state.data} />;
  }

  return (
    <StaffLayout title={title} staffName={user.ho_ten} activeItem="sessions">
      {route.kind === 'detail' && (
        <nav className="staff-breadcrumb" aria-label="Đường dẫn trang">
          <a href={staffSessionsPath}>Buổi liệu trình</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
      )}
      {content}
    </StaffLayout>
  );
}
