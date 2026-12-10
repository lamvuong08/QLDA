import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';

type CustomerHeaderProps = {
  activePage: 'home' | 'services' | 'packages';
  onUnavailable: (feature: string) => void;
  onBook: () => void;
};

export function CustomerHeader({ activePage, onUnavailable, onBook }: CustomerHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  function showUnavailable(feature: string) {
    setMenuOpen(false);
    onUnavailable(feature);
  }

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
        <button type="button" onClick={() => showUnavailable('Lịch của tôi')}>Lịch của tôi</button>
        <button type="button" onClick={() => showUnavailable('Đăng nhập')}>Đăng nhập</button>
        <Button className="spa-button" label="Đặt lịch ngay" variant="primary" onClick={() => { setMenuOpen(false); onBook(); }} />
      </nav>
      <nav className="catalog-mobile-navigation" aria-label="Điều hướng trên điện thoại">
        <a href="/">Trang chủ</a><span aria-hidden="true">·</span>
        <a href="/dich-vu" aria-current={activePage === 'services' ? 'page' : undefined}>Dịch vụ</a><span aria-hidden="true">·</span>
        <button type="button" onClick={() => onUnavailable('Tài khoản')}>Tài khoản</button>
      </nav>
    </header>
  );
}
