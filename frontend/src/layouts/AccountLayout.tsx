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
};

export function AccountLayout({ kind, title, mobileTitle, subtitle, mobileSubtitle, onUnavailable, onBook, children }: AccountLayoutProps) {
  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout showChatbot={kind === 'profile'} pageClassName={`account-page account-${kind}-page`} footer={{ onBook }}>
        <CustomerHeader activePage="account" onUnavailable={onUnavailable} onBook={onBook} />
        <main id="main-content" className="account-main">
          <Stack className="account-heading">
            <Heading level={1} className="account-title"><span className={mobileTitle ? 'account-desktop-only' : undefined}>{title}</span>{mobileTitle && <span className="account-mobile-only">{mobileTitle}</span>}</Heading>
            <Text as="p" className="account-subtitle"><span className="account-desktop-only">{subtitle}</span><span className="account-mobile-only">{mobileSubtitle}</span></Text>
          </Stack>
          {children}
          <aside className="account-security-note" aria-label="Thông tin tài khoản">
            <Text as="p" className="account-security-title">{kind === 'register' ? 'Thông tin đăng ký được lưu vào hệ thống.' : 'Vui lòng giữ bí mật thông tin đăng nhập của bạn.'}</Text>
          </aside>
        </main>
      </CustomerLayout>
    </>
  );
}
