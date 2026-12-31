import type { ReactNode } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { CalendarDays, ChartColumn, ClipboardList, Clock, LayoutDashboard, MessageCircle, Package, Sparkles, Users } from 'lucide-react';
import { WorkspaceSidebar } from '../components/WorkspaceSidebar';
import type { WorkspaceNavItem } from '../components/WorkspaceSidebar';
import { adminAppointmentsPath } from '../features/admin-appointments/routes';
import { adminPackagesPath, adminServicesPath } from '../features/admin-catalog/routes';
import { adminChatbotNavKey, adminChatbotPath } from '../features/admin-chatbot/routes';
import { adminOrdersPath } from '../features/admin-orders/routes';
import { adminReportsPath } from '../features/admin-reports/routes';
import { adminShiftsPath } from '../features/admin-shifts/routes';

// A11 sidebar. Only pages that exist get a link; the rest open the "coming soon" notice.
const adminNavItems: WorkspaceNavItem[] = [
  { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard, href: '/quan-tri' },
  { key: 'appointments', label: 'Lịch hẹn', icon: CalendarDays, href: adminAppointmentsPath },
  { key: 'schedules', label: 'Lịch làm việc', icon: Clock, href: adminShiftsPath },
  { key: 'services', label: 'Dịch vụ', icon: Sparkles, href: adminServicesPath },
  { key: 'packages', label: 'Gói liệu trình', icon: Package, href: adminPackagesPath },
  { key: 'orders', label: 'Đơn hàng', icon: ClipboardList, href: adminOrdersPath },
  { key: 'accounts', label: 'Tài khoản', icon: Users, href: '/quan-tri/tai-khoan' },
  { key: 'reports', label: 'Báo cáo', icon: ChartColumn, href: adminReportsPath },
  { key: adminChatbotNavKey, label: 'Trợ lý An Mộc', icon: MessageCircle, href: adminChatbotPath },
];

type AdminLayoutProps = {
  activeItem: string; title: string; workspaceLabel?: string; description?: string; headerActions?: ReactNode;
  onUnavailable: (feature: string) => void; children: ReactNode;
};

export function AdminLayout({ activeItem, title, workspaceLabel, description, headerActions, onUnavailable, children }: AdminLayoutProps) {
  return (
    <div className={workspaceLabel ? 'admin-page admin-catalog-page' : 'admin-page'}>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <WorkspaceSidebar brandHref="/quan-tri" roleLabel="Quản trị viên" menuLabel="Menu quản trị"
        navigationLabel="Điều hướng quản trị" menuId="admin-sidebar-links" activeItem={activeItem} items={adminNavItems}
        profileLink={{ href: '/ho-so', label: 'Hồ sơ của tôi', active: activeItem === 'profile' }}
        onUnavailable={onUnavailable} />
      <main id="main-content" className="admin-main" tabIndex={-1}>
        <header>
          {workspaceLabel && <div className="admin-workspace-label"><span>{workspaceLabel}</span><span>Quản trị viên</span></div>}
          {description || headerActions ? <Stack className="assistant-page-heading" direction="horizontal">
            <Stack gap={2}>
              <Heading level={1} className="admin-title">{title}</Heading>
              {description && <Text as="p" className="assistant-page-description">{description}</Text>}
            </Stack>
            {headerActions}
          </Stack> : <Heading level={1} className="admin-title">{title}</Heading>}
        </header>
        {children}
      </main>
    </div>
  );
}
