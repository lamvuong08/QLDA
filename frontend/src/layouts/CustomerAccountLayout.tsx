import { navigateCustomer } from '../features/chatbot/customerNavigation';
import type { ReactNode } from 'react';
import { Avatar } from '@astryxdesign/core/Avatar';
import { ClipboardList, LogOut, UserRound } from 'lucide-react';
import { CustomerHeader } from '../components/CustomerHeader';
import { LogoutButton } from '../features/auth/LogoutButton';
import type { AccountUser } from '../features/auth/auth.api';
import { customerOrdersPath } from '../features/customer-orders/routes';
import { CustomerLayout } from './CustomerLayout';
import '../styles/customer-account.css';

type CustomerAccountLayoutProps = {
  customer: Pick<AccountUser, 'ho_ten' | 'avatar'>;
  section: 'profile' | 'orders';
  children: ReactNode;
};

const book = () => navigateCustomer('/dat-lich');
const navigation = [
  { section: 'profile', href: '/ho-so', label: 'Hồ sơ cá nhân', icon: UserRound },
  { section: 'orders', href: customerOrdersPath, label: 'Gói và đơn hàng của tôi', icon: ClipboardList },
] as const;

export function CustomerAccountLayout({ customer, section, children }: CustomerAccountLayoutProps) {
  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout className="customer-account-layout" pageClassName={`account-page customer-account-page${section === 'orders' ? ' customer-orders-page' : ''}`} footer={{ onBook: book }}>
        <CustomerHeader activePage="account" onBook={book} />
        <div className="customer-account-grid">
          <aside className="customer-account-sidebar" aria-label="Tài khoản khách hàng">
            <div className="customer-account-identity">
              <Avatar className="customer-account-avatar" src={customer.avatar || undefined} size={48} tooltip={false} aria-hidden="true" />
              <strong>{customer.ho_ten}</strong>
            </div>
            <nav className="customer-account-nav" aria-label="Điều hướng tài khoản">
              {navigation.map(({ section: item, href, label, icon: Icon }) => (
                <a key={item} href={href} aria-current={item === section ? 'page' : undefined}>
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                </a>
              ))}
            </nav>
            <div className="customer-account-exit">
              <LogoutButton className="customer-account-logout" icon={<LogOut size={18} aria-hidden="true" />} />
            </div>
          </aside>
          <main id="main-content" className="customer-account-content" tabIndex={-1}>
            {children}
          </main>
        </div>
      </CustomerLayout>
    </>
  );
}
