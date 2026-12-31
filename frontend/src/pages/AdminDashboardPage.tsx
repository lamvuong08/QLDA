import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Banknote,
  CalendarDays,
  ClipboardList,
  Clock,
  MessageCircle,
  Package,
  RotateCw,
  Sparkles,
  Users,
} from 'lucide-react';
import { FeatureNotice } from '../components/FeatureNotice';
import { adminAppointmentsPath } from '../features/admin-appointments/routes';
import { adminPackagesPath, adminServicesPath } from '../features/admin-catalog/routes';
import { adminChatbotPath } from '../features/admin-chatbot/routes';
import { adminOrderPath, adminOrdersPath } from '../features/admin-orders/routes';
import { formatFullRevenue } from '../features/admin-reports/reports';
import type { ReportSummary } from '../features/admin-reports/reports';
import { reportErrorMessage, reportsApi } from '../features/admin-reports/reports.api';
import { adminReportsPath } from '../features/admin-reports/routes';
import { adminShiftsPath } from '../features/admin-shifts/routes';
import type { AccountUser } from '../features/auth/auth.api';
import { displayDate, spaNow } from '../features/booking/model';
import { DashboardKpiCard, DashboardPanel } from '../features/dashboard/DashboardParts';
import {
  formatTodayAppointmentsSubline,
  monthToDateRange,
  summarizeTodayAppointments,
  upcomingTodayAppointments,
} from '../features/dashboard/model';
import { useDashboardResource } from '../features/dashboard/useDashboardResource';
import { displayOrderCode, formatOrderPrice, orderErrorMessage } from '../features/orders/orderPresentation';
import { ordersApi } from '../features/orders/orders.api';
import type { OrderPage } from '../features/orders/orders.api';
import { StatusBadge } from '../features/staff-appointments/StaffAppointmentParts';
import { staffAppointmentErrorMessage, staffAppointmentsApi } from '../features/staff-appointments/staffAppointments.api';
import type { StaffAppointmentRecord } from '../features/staff-appointments/staffAppointments.api';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AdminLayout } from '../layouts/AdminLayout';
import '../styles/admin.css';
import '../styles/staff-appointments.css';
import '../styles/dashboard.css';

type AdminRevenueOverview = {
  todaySummary: ReportSummary;
  monthSummary: ReportSummary;
};

const quickLinks = [
  { label: 'Lịch làm việc', href: adminShiftsPath, icon: Clock },
  { label: 'Dịch vụ', href: adminServicesPath, icon: Sparkles },
  { label: 'Gói liệu trình', href: adminPackagesPath, icon: Package },
  { label: 'Tài khoản', href: '/quan-tri/tai-khoan', icon: Users },
  { label: 'Trợ lý An Mộc', href: adminChatbotPath, icon: MessageCircle },
] as const;

export default function AdminDashboardPage({ user }: { user: AccountUser }) {
  const notice = useFeatureNotice();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const today = spaNow(new Date(nowMs)).date;
  const monthRange = monthToDateRange(today);

  const revenue = useDashboardResource<AdminRevenueOverview>(
    async signal => {
      const [todaySummary, monthSummary] = await Promise.all([
        reportsApi.summary(today, today, signal),
        reportsApi.summary(monthRange.from, monthRange.to, signal),
      ]);
      return { todaySummary, monthSummary };
    },
    reportErrorMessage,
    refreshToken,
  );

  const appointments = useDashboardResource<StaffAppointmentRecord[]>(
    signal => staffAppointmentsApi.list(today, today, { signal }),
    error => staffAppointmentErrorMessage(error, { isAdmin: true }),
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

  return (
    <AdminLayout
      activeItem="overview"
      title="Tổng quan"
      onUnavailable={notice.showUpcoming}
    >
      <div className="dash-page staff-workspace">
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

        <section className="dash-kpi-grid" aria-label="Số liệu tổng quan hôm nay">
          <DashboardKpiCard
            title="Doanh thu hôm nay"
            href={adminReportsPath}
            icon={<Banknote size={18} />}
            state={revenue.state}
            onRetry={revenue.retry}
            renderValue={({ todaySummary, monthSummary }) => ({
              value: formatFullRevenue(todaySummary.totals.revenue.total),
              subline: `Tháng này: ${formatFullRevenue(monthSummary.totals.revenue.total)}`,
            })}
          />

          <DashboardKpiCard
            title="Lịch hẹn hôm nay"
            href={adminAppointmentsPath}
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
            title="Đang phục vụ"
            href={adminAppointmentsPath}
            icon={<Activity size={18} />}
            state={appointments.state}
            onRetry={appointments.retry}
            renderValue={items => {
              const counts = summarizeTodayAppointments(items);
              return {
                value: String(counts.activeServiceCount),
                subline: `${counts.checkedIn} đã tiếp nhận · ${counts.inService} đang thực hiện`,
              };
            }}
          />

          <DashboardKpiCard
            title="Đơn chờ thu tiền"
            href={adminOrdersPath}
            icon={<ClipboardList size={18} />}
            state={pendingOrders.state}
            onRetry={pendingOrders.retry}
            renderValue={page => ({
              value: String(page.total),
              subline: 'Đơn chờ thanh toán tại quầy',
            })}
          />
        </section>

        <div className="dash-panels-grid">
          <DashboardPanel
            title="Lịch hẹn sắp tới hôm nay"
            viewAllHref={adminAppointmentsPath}
            state={appointments.state}
            onRetry={appointments.retry}
            isEmpty={items => upcomingTodayAppointments(items, nowMs, 6).length === 0}
            emptyMessage="Chưa có lịch hẹn sắp tới nào trong hôm nay."
          >
            {items => {
              const upcoming = upcomingTodayAppointments(items, nowMs, 6);
              return (
                <ul className="dash-list">
                  {upcoming.map(item => (
                    <li key={item.id} className="dash-list-item">
                      <div className="dash-item-main">
                        <div className="dash-item-top">
                          <span className="dash-time-pill">{item.starts} – {item.ends}</span>
                          <span className="dash-item-primary">{item.customerName}</span>
                        </div>
                        <p className="dash-item-sub">
                          {item.serviceName} · Nhân viên: {item.staffName}
                        </p>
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
            viewAllHref={adminOrdersPath}
            state={pendingOrders.state}
            onRetry={pendingOrders.retry}
            isEmpty={page => page.items.length === 0}
            emptyMessage="Hiện không có đơn hàng nào đang chờ thu tiền."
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
                      <a href={adminOrderPath(order.id)} className="dash-row-action">
                        Xem đơn
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </DashboardPanel>
        </div>

        <section className="admin-card dash-quick-section" aria-label="Truy cập nhanh">
          <h2 className="dash-quick-title">Truy cập nhanh</h2>
          <div className="dash-quick-grid">
            {quickLinks.map(item => {
              const Icon = item.icon;
              return (
                <a key={item.href} href={item.href} className="dash-quick-link">
                  <span className="dash-quick-icon" aria-hidden="true">
                    <Icon size={16} />
                  </span>
                  <span className="dash-quick-label">{item.label}</span>
                </a>
              );
            })}
          </div>
        </section>
      </div>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </AdminLayout>
  );
}
