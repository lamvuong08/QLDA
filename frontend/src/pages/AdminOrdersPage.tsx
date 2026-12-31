import { useCallback, useEffect, useState } from 'react';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Heading } from '@astryxdesign/core/Heading';
import { X } from 'lucide-react';
import { FeatureNotice } from '../components/FeatureNotice';
import { adminAppointmentsPath } from '../features/admin-appointments/routes';
import { adminOrderPath, adminOrdersPath, matchAdminOrders } from '../features/admin-orders/routes';
import type { AdminOrdersRoute } from '../features/admin-orders/routes';
import { OrderLoadError, OrderLoading } from '../features/orders/OrderControls';
import { displayOrderCode } from '../features/orders/orderPresentation';
import { orderIdFromPath, ordersApi } from '../features/orders/orders.api';
import { useOrderResource } from '../features/orders/useOrderResource';
import { OrderDetail } from '../features/staff-orders/OrderDetails';
import { OrderList } from '../features/staff-orders/OrderList';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AdminLayout } from '../layouts/AdminLayout';
import '../styles/staff-orders.css';

export default function AdminOrdersPage({ route }: { route: AdminOrdersRoute }) {
  const notice = useFeatureNotice();
  const [selectedId, setSelectedId] = useState<string | null>(() => (route.kind === 'detail' ? route.id : null));
  const [refreshToken, setRefreshToken] = useState(0);
  const [dialogLocked, setDialogLocked] = useState(false);

  // Sync drawer selection if parent route prop or browser back/forward changes between /quan-tri/don-hang and /quan-tri/don-hang/:id.
  useEffect(() => {
    setSelectedId(route.kind === 'detail' ? route.id : null);
  }, [route]);

  useEffect(() => {
    function syncFromHistory() {
      const matched = matchAdminOrders(window.location.pathname.replace(/\/+$/, '') || '/');
      if (matched) setSelectedId(matched.kind === 'detail' ? matched.id : null);
    }
    window.addEventListener('popstate', syncFromHistory);
    return () => window.removeEventListener('popstate', syncFromHistory);
  }, []);

  const openOrderDrawer = useCallback((orderId: number) => {
    const nextId = String(orderId);
    const targetPath = adminOrderPath(orderId);
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setSelectedId(nextId);
  }, []);

  const closeOrderDrawer = useCallback(() => {
    if (dialogLocked) return;
    setSelectedId(null);
    if (window.location.pathname !== adminOrdersPath) {
      window.history.pushState(null, '', adminOrdersPath);
    }
  }, [dialogLocked]);

  const load = useCallback(async () => ordersApi.detail(orderIdFromPath(selectedId ?? '')), [selectedId]);
  const { state, retry } = useOrderResource(selectedId === null ? null : load);

  const drawerHeading = state.status === 'ready'
    ? `Đơn ${displayOrderCode(state.data)}`
    : 'Chi tiết đơn hàng';

  return (
    <>
      <AdminLayout activeItem="orders" title="Đơn hàng" onUnavailable={notice.showUpcoming}>
        <div className="staff-workspace admin-orders-workspace">
          <OrderList
            orderHref={adminOrderPath}
            onOpenOrder={openOrderDrawer}
            refreshToken={refreshToken}
            createHref={null}
            paymentHref={null}
            sessionHref={null}
            subtitle="Theo dõi toàn bộ đơn dịch vụ lẻ, gói liệu trình, trạng thái thanh toán và tiến độ sử dụng dịch vụ."
            emptyHint="Đơn hàng sẽ xuất hiện tại đây khi khách đặt lịch trực tuyến hoặc nhân viên lập đơn tại quầy."
          />
        </div>
      </AdminLayout>

      <Drawer
        isOpen={selectedId !== null}
        purpose={dialogLocked ? 'required' : 'info'}
        onOpenChange={open => { if (!open && !dialogLocked) closeOrderDrawer(); }}
        width={504}
        label={drawerHeading}
        className="admin-dialog shift-drawer staff-workspace admin-order-drawer"
      >
        {selectedId !== null && (
          <div className="shift-drawer-content admin-order-drawer-content">
            <header className="admin-order-drawer-header">
              <div className="admin-order-drawer-title-group">
                <span className="admin-order-drawer-eyebrow">Chi tiết đơn hàng</span>
                <Heading level={2} className="admin-card-title">{drawerHeading}</Heading>
              </div>
              <button
                type="button"
                className="admin-order-drawer-close"
                aria-label="Đóng chi tiết đơn hàng"
                disabled={dialogLocked}
                onClick={closeOrderDrawer}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            {state.status === 'loading' ? (
              <div className="admin-order-drawer-state">
                <OrderLoading label="Đang tải đơn hàng…" />
              </div>
            ) : state.status === 'error' ? (
              <div className="admin-order-drawer-state">
                <Heading level={3} className="admin-order-drawer-error-title">Chưa thể mở đơn hàng</Heading>
                <OrderLoadError error={state.error} onRetry={retry} buttonClass="staff-secondary" />
              </div>
            ) : (
              <OrderDetail
                order={state.data}
                hideHeading
                listHref={adminOrdersPath}
                paymentHref={null}
                sessionHref={null}
                appointmentsHref={adminAppointmentsPath}
                onClose={closeOrderDrawer}
                onOrderUpdated={() => setRefreshToken(value => value + 1)}
                onDialogOpenChange={setDialogLocked}
              />
            )}
          </div>
        )}
      </Drawer>

      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
