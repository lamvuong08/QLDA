import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { AccountLayout } from '../layouts/AccountLayout';
import { CustomerAccountLayout } from '../layouts/CustomerAccountLayout';
import { AccountField } from '../features/auth/AccountField';
import type { AccountUser } from '../features/auth/auth.api';
import { LogoutButton } from '../features/auth/LogoutButton';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { FeatureNotice } from '../components/FeatureNotice';
export function ProfilePage({ user }: { user: AccountUser }) {
  const notice = useFeatureNotice();
  const information = (
    <section className="account-form" aria-label="Thông tin cá nhân">
      <Heading level={2} className="account-card-title account-desktop-only">Thông tin của bạn</Heading><Text as="p" className="account-card-description">Chỉ hiển thị thông tin tài khoản của chính bạn.</Text>
      <AccountField disabled id="profile-name" name="fullName" label="Họ tên" value={user.ho_ten} autoComplete="name" onChange={() => {}} />
      <AccountField disabled id="profile-email" name="email" label="Email" type="email" value={user.email} autoComplete="email" onChange={() => {}} />
      <AccountField disabled id="profile-phone" name="phone" label="Số điện thoại" mobileLabel="Điện thoại" type="tel" value={user.sdt ?? ''} placeholder="Chưa cập nhật" autoComplete="tel" onChange={() => {}} />
      <Text as="p">Vai trò: {user.role === 'CUSTOMER' ? 'Khách hàng' : user.role === 'STAFF' ? 'Nhân viên' : 'Quản trị'}</Text>
      <Text as="p" className="account-status">Thông tin hiện chỉ để xem. Chức năng chỉnh sửa hồ sơ chưa được tích hợp.</Text>
      {user.role !== 'CUSTOMER' && <LogoutButton />}
    </section>
  );
  if (user.role === 'CUSTOMER') return (
    <CustomerAccountLayout customer={user} section="profile">
      <header className="customer-profile-heading">
        <Heading level={1} className="account-title">Hồ sơ cá nhân</Heading>
        <Text as="p" className="account-subtitle">Thông tin tài khoản của bạn.</Text>
      </header>
      {information}
      <aside className="account-security-note" aria-label="Thông tin tài khoản">
        <Text as="p" className="account-security-title">Vui lòng giữ bí mật thông tin đăng nhập của bạn.</Text>
      </aside>
    </CustomerAccountLayout>
  );

  return <><AccountLayout kind="profile" title="Hồ sơ cá nhân" subtitle="Thông tin tài khoản của bạn." mobileSubtitle="Thông tin tài khoản của bạn." onUnavailable={notice.showUpcoming} onBook={notice.book}>
    {information}
  </AccountLayout><FeatureNotice dialogRef={notice.dialogRef} message={notice.message} /></>;
}
