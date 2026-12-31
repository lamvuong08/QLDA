import { useEffect, useState } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { FeatureNotice } from '../components/FeatureNotice';
import { ProfileContent } from '../features/auth/ProfileContent';
import type { AccountUser } from '../features/auth/auth.api';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AdminLayout } from '../layouts/AdminLayout';
import { CustomerAccountLayout } from '../layouts/CustomerAccountLayout';
import { StaffLayout } from '../layouts/StaffLayout';

export function ProfilePage({ user }: { user: AccountUser }) {
  const notice = useFeatureNotice();
  const [currentUser, setCurrentUser] = useState<AccountUser>(user);

  useEffect(() => {
    setCurrentUser(user);
  }, [user.user_id, user.email, user.ho_ten, user.sdt, user.avatar, user.role]);

  const content = <ProfileContent user={currentUser} onUserUpdated={setCurrentUser} />;

  if (currentUser.role === 'CUSTOMER') {
    return (
      <CustomerAccountLayout customer={currentUser} section="profile">
        <header className="customer-profile-heading">
          <Heading level={1} className="account-title">Hồ sơ cá nhân</Heading>
          <Text as="p" className="account-subtitle">Quản lý thông tin liên hệ và bảo mật tài khoản.</Text>
        </header>
        {content}
      </CustomerAccountLayout>
    );
  }

  if (currentUser.role === 'STAFF') {
    return (
      <StaffLayout activeItem="profile" title="Hồ sơ cá nhân" staffName={currentUser.ho_ten}>
        {content}
      </StaffLayout>
    );
  }

  return (
    <>
      <AdminLayout
        activeItem="profile"
        title="Hồ sơ cá nhân"
        description="Quản lý thông tin liên hệ và bảo mật tài khoản quản trị."
        onUnavailable={notice.showUpcoming}
      >
        {content}
      </AdminLayout>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
