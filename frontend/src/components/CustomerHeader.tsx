import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useAuth } from '../context/AuthContext';
import { accountNavigation } from '../features/auth/authorization';

type CustomerHeaderProps = {
  activePage: 'home' | 'services' | 'packages' | 'account' | 'booking' | 'appointments';
  onUnavailable?: (feature: string) => void;
  onBook: () => void;
};

export function CustomerHeader({ activePage, onBook }: CustomerHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth();
  const accountLinks = accountNavigation(user?.role);
  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';

  return (
    <header className="site-header">
      <a className="brand" href="/" aria-label="An Mộc — Trang chủ">
        <span className="brand-desktop">AN MỘC</span><span className="brand-mobile">AN MỘC SPA</span>
      </a>
      <button className="menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? 'Đóng' : 'Menu'}</button>
      <nav id="main-navigation" className={`navigation${menuOpen ? ' is-open' : ''}`} aria-label="Điều hướng chính">
        <a href="/" aria-current={activePage === 'home' ? 'page' : undefined}>Trang chủ</a>
        <a href="/dich-vu" aria-current={activePage === 'services' ? 'page' : undefined}>Dịch vụ</a>
        <a href="/goi-lieu-trinh" aria-current={activePage === 'packages' ? 'page' : undefined}>Gói liệu trình</a>
        <a href="/lich-hen" aria-current={activePage === 'appointments' ? 'page' : undefined}>Lịch của tôi</a>
        {accountLinks.map(link => <a key={link.href} href={link.href} aria-current={currentPath === link.href ? 'page' : undefined}>{link.label}</a>)}
        <Button className="spa-button" label="Đặt lịch ngay" variant="primary" onClick={() => { setMenuOpen(false); onBook(); }} />
      </nav>
      <nav className="catalog-mobile-navigation" aria-label="Điều hướng trên điện thoại">
        <a href="/">Trang chủ</a><span aria-hidden="true">·</span>
        <a href="/dich-vu" aria-current={activePage === 'services' ? 'page' : undefined}>Dịch vụ</a><span aria-hidden="true">·</span>
        {activePage === 'appointments' ? <><a href="/lich-hen" aria-current="page">Lịch của tôi</a><span aria-hidden="true">·</span><a href={user ? '/ho-so' : '/dang-nhap'}>Tài khoản</a></> : accountLinks.map((link, index) => <span key={link.href}>{index > 0 && <span aria-hidden="true"> · </span>}<a href={link.href} aria-current={currentPath === link.href ? 'page' : undefined}>{link.label}</a></span>)}
      </nav>
    </header>
  );
}
