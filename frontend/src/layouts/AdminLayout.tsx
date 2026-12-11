import type { ReactNode } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';

type AdminNavItem = { key: string; label: string; href?: string };

// A11 sidebar. Only pages that exist get a link; the rest open the "coming soon" notice.
const adminNavItems: AdminNavItem[] = [
  { key: 'overview', label: 'Tổng quan' },
  { key: 'appointments', label: 'Lịch hẹn' },
  { key: 'schedules', label: 'Lịch làm việc' },
  { key: 'services', label: 'Dịch vụ' },
  { key: 'packages', label: 'Gói liệu trình' },
  { key: 'orders', label: 'Đơn hàng' },
  { key: 'accounts', label: 'Tài khoản', href: '/quan-tri/tai-khoan' },
  { key: 'reports', label: 'Báo cáo' },
  { key: 'ai-chat', label: 'Chatbot AI' },
  { key: 'reminders', label: 'Nhắc lịch' },
];

type AdminLayoutProps = { activeItem: string; title: string; subtitle: string; onUnavailable: (feature: string) => void; children: ReactNode };

export function AdminLayout({ activeItem, title, subtitle, onUnavailable, children }: AdminLayoutProps) {
  return (
    <div className="admin-page">
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/quan-tri/tai-khoan" aria-label="An Mộc — Quản trị viên">
          <span>AN MỘC</span><span className="admin-brand-role">QUẢN TRỊ VIÊN</span>
        </a>
        <nav className="admin-nav" aria-label="Điều hướng quản trị">
          {adminNavItems.map(item => item.href
            ? <a key={item.key} href={item.href} aria-current={item.key === activeItem ? 'page' : undefined}>{item.label}</a>
            : <button key={item.key} type="button" onClick={() => onUnavailable(item.label)}>{item.label}</button>)}
        </nav>
        <button className="admin-logout" type="button" onClick={() => onUnavailable('Đăng xuất')}>Đăng xuất</button>
      </aside>
      <main id="main-content" className="admin-main">
        <div className="admin-topbar">
          <Text as="p" className="admin-eyebrow">Không gian vận hành</Text>
          <Text as="p" className="admin-actor">Quản trị viên</Text>
        </div>
        <Heading level={1} className="admin-title">{title}</Heading>
        <Text as="p" className="admin-subtitle">{subtitle}</Text>
        {children}
      </main>
    </div>
  );
}
