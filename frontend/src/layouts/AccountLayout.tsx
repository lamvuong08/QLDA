import type { ReactNode } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { CustomerLayout } from './CustomerLayout';
import { CustomerHeader } from '../components/CustomerHeader';

type AccountLayoutProps = {
  kind: 'login' | 'register' | 'profile';
  title: string;
  mobileTitle?: string;
  subtitle: string;
  mobileSubtitle: string;
  onUnavailable: (feature: string) => void;
  onBook: () => void;
  children: ReactNode;
  mode?: 'demo' | 'live';
};

export function AccountLayout({ kind, title, mobileTitle, subtitle, mobileSubtitle, onUnavailable, onBook, children, mode = 'demo' }: AccountLayoutProps) {
  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout pageClassName={`account-page account-${kind}-page`} footer={{ onBook }}>
        <CustomerHeader activePage="account" onUnavailable={onUnavailable} onBook={onBook} />
        <main id="main-content" className="account-main">
          <Stack className="account-heading">
            <Heading level={1} className="account-title"><span className={mobileTitle ? 'account-desktop-only' : undefined}>{title}</span>{mobileTitle && <span className="account-mobile-only">{mobileTitle}</span>}</Heading>
            <Text as="p" className="account-subtitle"><span className="account-desktop-only">{subtitle}</span><span className="account-mobile-only">{mobileSubtitle}</span></Text>
          </Stack>
          {children}
          {mode === 'live' ? <aside className="account-demo-note" aria-label="Đăng ký tài khoản">
            <Text as="p" className="account-demo-title">Thông tin đăng ký được lưu vào hệ thống.</Text>
            {import.meta.env.DEV && <Text as="p" className="account-demo-copy">Đăng ký đang dùng API thật tại môi trường local. Đăng nhập và hồ sơ vẫn là minh họa cho đến khi hoàn tất tích hợp.</Text>}
          </aside> : <aside className="account-demo-note" aria-label="Chế độ minh họa">
            <Text as="p" className="account-demo-title">Chế độ minh họa · Không dùng thông tin hay mật khẩu thật.</Text>
            <Text as="p" className="account-demo-copy">Thông tin không được xác thực, chỉ dùng để xem thử giao diện. Thay đổi hồ sơ chỉ lưu trong phiên minh họa của tab này.</Text>
          </aside>}
        </main>
      </CustomerLayout>
    </>
  );
}
