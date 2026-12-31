import { useCallback, useEffect, useState } from 'react';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Clock,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import type { ListedShift } from '../features/admin-shifts/appointments';
import { shiftErrorMessage } from '../features/admin-shifts/shifts.api';
import type { AccountUser } from '../features/auth/auth.api';
import { displayDate, spaNow } from '../features/booking/model';
import { DashboardKpiCard, DashboardPanel } from '../features/dashboard/DashboardParts';
import {
  formatOpenShiftsSummary,
  formatTodayAppointmentsSubline,
  openShiftWindows,
  selectStaffSpotlightAppointment,
  summarizeTodayAppointments,
} from '../features/dashboard/model';
import { useDashboardResource } from '../features/dashboard/useDashboardResource';
import { displayOrderCode, formatOrderPrice, orderErrorMessage } from '../features/orders/orderPresentation';
import { ordersApi } from '../features/orders/orders.api';
import type { OrderPage } from '../features/orders/orders.api';
import { StatusBadge } from '../features/staff-appointments/StaffAppointmentParts';
import { sortByTime } from '../features/staff-appointments/model';
import { staffAppointmentsPath } from '../features/staff-appointments/routes';
import {
  staffAppointmentErrorMessage,
  staffAppointmentsApi,
  staffPaymentStatuses,
} from '../features/staff-appointments/staffAppointments.api';
import type { StaffAppointmentRecord } from '../features/staff-appointments/staffAppointments.api';
import { staffOrderPath, staffOrdersPath } from '../features/staff-orders/routes';
import { staffShiftsPath } from '../features/staff-shifts/routes';
import { staffShiftsApi } from '../features/staff-shifts/staffShifts.api';
import { StaffLayout } from '../layouts/StaffLayout';
import '../styles/admin.css';
import '../styles/staff-appointments.css';
import '../styles/dashboard.css';

export default function StaffDashboardPage({ user }: { user: AccountUser }) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const today = spaNow(new Date(nowMs)).date;

  const appointments = useDashboardResource<StaffAppointmentRecord[]>(
    signal => staffAppointmentsApi.list(today, today, { signal }),
    error => staffAppointmentErrorMessage(error),
    refreshToken,
  );

  const shifts = useDashboardResource<ListedShift[]>(
    () => staffShiftsApi.list(today, today),
    shiftErrorMessage,
    refreshToken,
  );

  const pendingOrders = useDashboardResource<OrderPage>(
    signal => ordersApi.list('staff', { page: 1, limit: 5, status: 'PENDING' }, signal),
    orderErrorMessage,
    refreshToken,
  );

  const handleRefreshAll = useCallback(() => {
    setNowMs(Date.now());
    setRefreshToken(value => value + 1);
  }, []);

  const spotlight =
    appointments.state.status === 'ready'
      ? selectStaffSpotlightAppointment(appointments.state.data, nowMs)
      : null;

  return (
    <StaffLayout activeItem="overview" title="Tổng quan" staffName={user.ho_ten}>
      <div className="dash-page">
        <div className="dash-topbar">
          <div className="dash-topbar-copy">
            <p className="dash-greeting">Xin chào, {user.ho_ten}</p>
            <p className="dash-today-label">
              <CalendarDays size={15} aria-hidden="true" />
              <span>Hôm nay, {displayDate(today, true)}</span>
            </p>
          </div>
          <button type="button" className="dash-refresh-btn" onClick={handleRefreshAll}>
            <RotateCw size={15} aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>

        <section className="dash-kpi-grid" aria-label="Số liệu công việc hôm nay">
          <DashboardKpiCard
            title="Lịch hẹn hôm nay"
            href={staffAppointmentsPath}
            icon={<CalendarDays size={18} />}
            state={appointments.state}
            onRetry={appointments.retry}
            renderValue={items => {
              const counts = summarizeTodayAppointments(items);
              return {
                value: String(counts.total),
                subline: formatTodayAppointmentsSubline(counts),
              };
            }}
          />

          <DashboardKpiCard
            title="Đã hoàn thành"
            href={staffAppointmentsPath}
            icon={<CheckCircle2 size={18} />}
            state={appointments.state}
            onRetry={appointments.retry}
            renderValue={items => {
              const counts = summarizeTodayAppointments(items);
              return {
                value: String(counts.completed),
                subline:
                  counts.activeServiceCount > 0
                    ? `${counts.activeServiceCount} lịch đang phục vụ`
                    : 'Các buổi đã hoàn tất hôm nay',
              };
            }}
          />

          <DashboardKpiCard
            title="Ca làm hôm nay"
            href={staffShiftsPath}
            icon={<Clock size={18} />}
            state={shifts.state}
            onRetry={shifts.retry}
            renderValue={items => {
              const windows = openShiftWindows(items);
              return {
                value: formatOpenShiftsSummary(items),
                subline:
                  windows.length > 0
                    ? `${windows.length} ca đang mở hôm nay`
                    : 'Chưa có ca làm được mở hôm nay',
                compactValue: true,
              };
            }}
          />

          <DashboardKpiCard
            title="Đơn chờ thu tiền"
            href={staffOrdersPath}
            icon={<ClipboardList size={18} />}
            state={pendingOrders.state}
            onRetry={pendingOrders.retry}
            renderValue={page => ({
              value: String(page.total),
              subline: 'Đơn chờ thu toàn Spa',
            })}
          />
        </section>

        <section
          className={`admin-card dash-spotlight${spotlight?.kind === 'in_service' ? ' dash-spotlight-active' : ''}`}
          aria-label="Lịch phục vụ nổi bật"
        >
          {appointments.state.status === 'loading' && (
            <div className="dash-spotlight-main" role="status" aria-busy="true">
              <Skeleton width="9rem" height="1.375rem" radius="rounded" />
              <Skeleton width="18rem" height="1.5rem" radius={2} />
              <Skeleton width="14rem" height="1rem" radius={2} />
              <span className="admin-sr-only">Đang tải thông tin khách phục vụ…</span>
            </div>
          )}

          {appointments.state.status === 'error' && (
            <>
              <div className="dash-spotlight-main" role="alert">
                <div className="dash-spotlight-eyebrow">
                  <span className="dash-state-icon" aria-hidden="true">
                    <CircleAlert size={18} />
                  </span>
                  <strong className="dash-panel-title">Không tải được lịch phục vụ tiếp theo</strong>
                </div>
                <p className="dash-error-text">{appointments.state.message}</p>
              </div>
              <button type="button" className="dash-retry-btn" onClick={appointments.retry}>
                <RotateCw size={14} aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </>
          )}

          {appointments.state.status === 'ready' && spotlight && (
            <>
              <div className="dash-spotlight-main">
                <div className="dash-spotlight-eyebrow">
                  <span
                    className={
                      spotlight.kind === 'in_service'
                        ? 'dash-spotlight-tag'
                        : 'dash-spotlight-tag dash-spotlight-tag-next'
                    }
                  >
                    <Sparkles size={13} aria-hidden="true" />
                    <span>
                      {spotlight.kind === 'in_service' ? 'Khách đang thực hiện' : 'Khách kế tiếp'}
                    </span>
                  </span>
                  <StatusBadge status={spotlight.appointment.status} />
                  <span className={`dash-payment-pill dash-payment-${spotlight.appointment.paymentStatus}`}>
                    {staffPaymentStatuses[spotlight.appointment.paymentStatus]}
                  </span>
                </div>
                <h2 className="dash-spotlight-title">{spotlight.appointment.customerName}</h2>
                <div className="dash-spotlight-meta">
                  <span>
                    Khung giờ: <strong>{spotlight.appointment.starts} – {spotlight.appointment.ends}</strong>
                  </span>
                  <span>
                    Dịch vụ: <strong>{spotlight.appointment.serviceName}</strong>
                  </span>
                </div>
              </div>
              <a href={staffAppointmentsPath} className="dash-primary-link">
                <span>Mở trang Lịch hẹn</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </>
          )}

          {appointments.state.status === 'ready' && !spotlight && (
            <>
              <div className="dash-spotlight-main">
                <h2 className="dash-spotlight-title">Chưa có khách đang thực hiện hoặc lịch sắp tới</h2>
                <p className="dash-item-sub">
                  Bạn có thể mở trang Lịch hẹn để kiểm tra toàn bộ lịch theo ngày và tuần.
                </p>
              </div>
              <a href={staffAppointmentsPath} className="dash-primary-link">
                <span>Mở trang Lịch hẹn</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </>
          )}
        </section>

        <div className="dash-panels-grid">
          <DashboardPanel
            title="Lịch hẹn hôm nay"
            viewAllHref={staffAppointmentsPath}
            state={appointments.state}
            onRetry={appointments.retry}
            isEmpty={items => items.length === 0}
            emptyMessage="Hôm nay bạn chưa có lịch hẹn được phân công."
          >
            {items => {
              const sorted = sortByTime(items);
              return (
                <ul className="dash-list">
                  {sorted.map(item => (
                    <li key={item.id} className="dash-list-item">
                      <div className="dash-item-main">
                        <div className="dash-item-top">
                          <span className="dash-time-pill">{item.starts} – {item.ends}</span>
                          <span className="dash-item-primary">{item.customerName}</span>
                        </div>
                        <p className="dash-item-sub">{item.serviceName}</p>
                      </div>
                      <div className="dash-item-aside">
                        <StatusBadge status={item.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              );
            }}
          </DashboardPanel>

          <DashboardPanel
            title="Đơn chờ thu tiền"
            subtitle="Toàn Spa"
            viewAllHref={staffOrdersPath}
            state={pendingOrders.state}
            onRetry={pendingOrders.retry}
            isEmpty={page => page.items.length === 0}
            emptyMessage="Hiện không có đơn hàng nào đang chờ thu tiền toàn Spa."
          >
            {page => (
              <ul className="dash-list">
                {page.items.map(order => (
                  <li key={order.id} className="dash-list-item">
                    <div className="dash-item-main">
                      <div className="dash-item-top">
                        <span className="dash-item-primary">{displayOrderCode(order)}</span>
                      </div>
                      <p className="dash-item-sub">{order.customer.name}</p>
                    </div>
                    <div className="dash-item-aside">
                      <span className="dash-price">{formatOrderPrice(order.total)}</span>
                      <a href={staffOrderPath(order.id, 'thanh-toan')} className="dash-row-action">
                        Thu tiền
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </DashboardPanel>
        </div>
      </div>
    </StaffLayout>
  );
}
