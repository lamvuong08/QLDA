import type { ReactNode } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { CalendarDays, ClipboardList, Clock, LayoutDashboard, Sparkles, UserRound } from 'lucide-react';
import { FeatureNotice } from '../components/FeatureNotice';
import { WorkspaceSidebar } from '../components/WorkspaceSidebar';
import type { WorkspaceNavItem } from '../components/WorkspaceSidebar';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { staffOrdersPath } from '../features/staff-orders/routes';
import { staffSessionsPath } from '../features/staff-sessions/routes';
import { staffShiftsPath } from '../features/staff-shifts/routes';
import { staffAppointmentsPath } from '../features/staff-appointments/routes';
import '../styles/staff-orders.css';

const staffNavItems: WorkspaceNavItem[] = [
  { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard, href: '/nhan-vien' },
  { key: 'appointments', label: 'Lịch hẹn', icon: CalendarDays, href: staffAppointmentsPath },
  { key: 'schedules', label: 'Lịch làm việc', icon: Clock, href: staffShiftsPath },
  { key: 'orders', label: 'Đơn hàng', icon: ClipboardList, href: staffOrdersPath },
  { key: 'sessions', label: 'Buổi liệu trình', icon: Sparkles, href: staffSessionsPath },
];

export function StaffLayout({ title, staffName, activeItem, children }: {
  title: string; staffName: string; activeItem: 'appointments' | 'orders' | 'overview' | 'profile' | 'schedules' | 'sessions'; children: ReactNode;
}) {
  const notice = useFeatureNotice();
  return (
    <div className="admin-page staff-workspace">
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <WorkspaceSidebar brandHref="/nhan-vien" roleLabel="Nhân viên Spa" menuLabel="Menu nhân viên" navigationLabel="Điều hướng nhân viên"
        menuId="staff-sidebar-links" items={staffNavItems} activeItem={activeItem} onUnavailable={notice.showUpcoming} />
      <main id="main-content" className="admin-main staff-main" tabIndex={-1}>
        <header className="staff-header">
          <Heading level={1} className="admin-title">{title}</Heading>
          <a
            href="/ho-so"
            className="staff-identity staff-identity-link"
            aria-current={activeItem === 'profile' ? 'page' : undefined}
          >
            <UserRound size={17} aria-hidden="true" />
            <span>{staffName}</span>
          </a>
        </header>
        {children}
      </main>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </div>
  );
}
