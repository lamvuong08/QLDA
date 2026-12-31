import { useRef, useState } from 'react';
import { LogOut, Menu, UserRound, X } from 'lucide-react';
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
  profileLink?: { href: string; label: string; active?: boolean };
  onUnavailable: (feature: string) => void;
};

export function WorkspaceSidebar({ brandHref, roleLabel, menuLabel, navigationLabel, menuId, items, activeItem, profileLink, onUnavailable }: WorkspaceSidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);

  return (
    <aside className="admin-sidebar" onKeyDown={event => {
      if (event.key === 'Escape' && menuOpen && menuToggle.current?.getClientRects().length) {
        setMenuOpen(false);
        menuToggle.current.focus();
      }
    }}>
      <div className="admin-sidebar-header">
        <a className="admin-brand" href={brandHref} aria-label={`An Mộc — ${roleLabel}`}>
          <span>AN MỘC</span><span className="admin-brand-role">{roleLabel}</span>
        </a>
        <button ref={menuToggle} className="admin-menu-toggle" type="button" aria-label={menuOpen ? 'Đóng menu' : menuLabel} aria-expanded={menuOpen} aria-controls={menuId} onClick={() => setMenuOpen(open => !open)}>
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>
      <div id={menuId} className={`admin-sidebar-links${menuOpen ? ' is-open' : ''}`}>
        <nav className="admin-nav" aria-label={navigationLabel}>
          {items.map(({ key, label, icon: ItemIcon, href }) => {
            const content = <><ItemIcon size={18} aria-hidden="true" />{label}</>;
            return href
              ? <a key={key} href={href} aria-current={key === activeItem ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{content}</a>
              : <button key={key} type="button" onClick={() => onUnavailable(label)}>{content}</button>;
          })}
        </nav>
        <div className="admin-sidebar-footer">
          {profileLink && (
            <a
              className="admin-profile-link"
              href={profileLink.href}
              aria-current={profileLink.active ? 'page' : undefined}
              onClick={() => setMenuOpen(false)}
            >
              <UserRound size={18} aria-hidden="true" />
              {profileLink.label}
            </a>
          )}
          <LogoutButton className="admin-logout" icon={<LogOut size={18} aria-hidden="true" />} />
        </div>
      </div>
    </aside>
  );
}
