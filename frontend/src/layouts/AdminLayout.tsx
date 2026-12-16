import { useState } from 'react';
import type { ReactNode } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Bell, CalendarDays, ChartColumn, ClipboardList, Clock, LayoutDashboard, LogOut, Menu, MessageCircle, Package, Sparkles, Users, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { LogoutButton } from '../features/auth/LogoutButton';

type AdminNavItem = { key: string; label: string; icon: LucideIcon; href?: string };

// A11 sidebar. Only pages that exist get a link; the rest open the "coming soon" notice.
const adminNavItems: AdminNavItem[] = [
  { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { key: 'appointments', label: 'Lịch hẹn', icon: CalendarDays },
  { key: 'schedules', label: 'Lịch làm việc', icon: Clock },
  { key: 'services', label: 'Dịch vụ', icon: Sparkles },
  { key: 'packages', label: 'Gói liệu trình', icon: Package },
  { key: 'orders', label: 'Đơn hàng', icon: ClipboardList },
  { key: 'accounts', label: 'Tài khoản', icon: Users, href: '/quan-tri/tai-khoan' },
  { key: 'reports', label: 'Báo cáo', icon: ChartColumn },
  { key: 'ai-chat', label: 'Chatbot AI', icon: MessageCircle },
  { key: 'reminders', label: 'Nhắc lịch', icon: Bell },
];

type AdminLayoutProps = { activeItem: string; title: string; onUnavailable: (feature: string) => void; children: ReactNode };

export function AdminLayout({ activeItem, title, onUnavailable, children }: AdminLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="admin-page">
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <a className="admin-brand" href="/quan-tri/tai-khoan" aria-label="An Mộc — Quản trị viên">
            <span>AN MỘC</span><span className="admin-brand-role">Quản trị viên</span>
          </a>
          <button className="admin-menu-toggle" type="button" aria-label="Menu quản trị" aria-expanded={menuOpen} aria-controls="admin-sidebar-links" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
        <div id="admin-sidebar-links" className={`admin-sidebar-links${menuOpen ? ' is-open' : ''}`}>
          <nav className="admin-nav" aria-label="Điều hướng quản trị">
            {adminNavItems.map(({ key, label, icon: ItemIcon, href }) => {
              const content = <><ItemIcon size={18} aria-hidden="true" />{label}</>;
              return href
                ? <a key={key} href={href} aria-current={key === activeItem ? 'page' : undefined}>{content}</a>
                : <button key={key} type="button" onClick={() => onUnavailable(label)}>{content}</button>;
            })}
          </nav>
          <div className="admin-sidebar-footer">
            <LogoutButton className="admin-logout" icon={<LogOut size={18} aria-hidden="true" />} />
          </div>
        </div>
      </aside>
      <main id="main-content" className="admin-main" tabIndex={-1}>
        <header><Heading level={1} className="admin-title">{title}</Heading></header>
        {children}
      </main>
    </div>
  );
}
