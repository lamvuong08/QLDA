import { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { LogoutButton } from '../features/auth/LogoutButton';

export type WorkspaceNavItem = { key: string; label: string; icon: LucideIcon; href?: string };

type WorkspaceSidebarProps = {
  brandHref: string;
  roleLabel: string;
  menuLabel: string;
  navigationLabel: string;
  menuId: string;
  items: readonly WorkspaceNavItem[];
  activeItem: string;
  onUnavailable: (feature: string) => void;
};

export function WorkspaceSidebar({ brandHref, roleLabel, menuLabel, navigationLabel, menuId, items, activeItem, onUnavailable }: WorkspaceSidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar-header">
        <a className="admin-brand" href={brandHref} aria-label={`An Mộc — ${roleLabel}`}>
          <span>AN MỘC</span><span className="admin-brand-role">{roleLabel}</span>
        </a>
        <button className="admin-menu-toggle" type="button" aria-label={menuLabel} aria-expanded={menuOpen} aria-controls={menuId} onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>
      <div id={menuId} className={`admin-sidebar-links${menuOpen ? ' is-open' : ''}`}>
        <nav className="admin-nav" aria-label={navigationLabel}>
          {items.map(({ key, label, icon: ItemIcon, href }) => {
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
  );
}
