import { useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { accountNavigation } from '../features/auth/authorization';

type CustomerHeaderProps = {
  activePage: 'home' | 'services' | 'packages' | 'account' | 'booking' | 'appointments';
  onUnavailable?: (feature: string) => void;
  onBook: () => void;
};

export function CustomerHeader({ activePage, onBook }: CustomerHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const { user } = useAuth();
  const accountLinks = accountNavigation(user?.role);
  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';

  return (
    <header className="site-header" onKeyDown={event => {
      if (event.key === 'Escape' && menuOpen && menuToggle.current?.getClientRects().length) {
        setMenuOpen(false);
        menuToggle.current.focus();
      }
    }}>
      <a className="brand" href="/" aria-label="An Mộc — Trang chủ">
        <span className="brand-desktop">AN MỘC</span><span className="brand-mobile">AN MỘC SPA</span>
      </a>
      <button ref={menuToggle} className="menu-toggle" type="button" aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'} aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen(open => !open)}>
        {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>
      <nav id="main-navigation" className={`navigation${menuOpen ? ' is-open' : ''}`} aria-label="Điều hướng chính" onClick={event => {
        if (event.target instanceof Element && event.target.closest('a[href]')) setMenuOpen(false);
      }}>
        <a href="/" aria-current={activePage === 'home' ? 'page' : undefined}>Trang chủ</a>
        <a href="/dich-vu" aria-current={activePage === 'services' ? 'page' : undefined}>Dịch vụ</a>
        <a href="/goi-lieu-trinh" aria-current={activePage === 'packages' ? 'page' : undefined}>Gói liệu trình</a>
        <a href="/lich-hen" aria-current={activePage === 'appointments' ? 'page' : undefined}>Lịch của tôi</a>
        {accountLinks.map(link => <a key={link.href} href={link.href} aria-current={currentPath === link.href ? 'page' : undefined}>{link.label}</a>)}
        <Button className="spa-button" label="Đặt lịch ngay" variant="primary" onClick={() => { setMenuOpen(false); onBook(); }} />
      </nav>
    </header>
  );
}
