import { useEffect, useState } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AccountLayout } from '../layouts/AccountLayout';
import { getWorkspace } from '../features/auth/auth.api';
import type { AccountUser } from '../features/auth/auth.api';
import { LogoutButton } from '../features/auth/LogoutButton';
import { AuthMessage, ForbiddenPage } from '../features/auth/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/apiClient';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { FeatureNotice } from '../components/FeatureNotice';
export function RoleHomePage({ role }: { role: 'STAFF' | 'ADMIN' }) {
  const notice = useFeatureNotice();
  const { user: currentUser, unauthorized, restore } = useAuth();
  const [user, setUser] = useState<AccountUser | null>(null), [failure, setFailure] = useState(''), [forbidden, setForbidden] = useState(false), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setUser(null); setFailure(''); setForbidden(false);
    getWorkspace(role).then(value => { if (active) setUser(value); }).catch(error => {
      if (!active) return;
      if (error instanceof ApiError && error.status === 401) unauthorized();
      else if (error instanceof ApiError && error.status === 403) {
        setForbidden(true);
        // The account role may have changed since /users/me was restored.
        // Keep the denied page visible while obtaining the current server identity.
        void restore({ background: true });
      }
      else setFailure('Chưa tải được thông tin tài khoản. Vui lòng thử lại.');
    });
    return () => { active = false; };
  }, [role, attempt, unauthorized, restore]);
  if (forbidden) return <ForbiddenPage role={currentUser?.role ?? role} />;
  if (failure) return <AuthMessage title="Chưa tải được khu vực làm việc" message={failure} action={<Button className="spa-button" label="Thử lại" onClick={() => setAttempt(v => v + 1)} />} />;
  if (!user) return <AuthMessage title="Đang tải thông tin tài khoản" message="Vui lòng chờ trong giây lát." />;
  return <><AccountLayout kind="profile" title={role === 'STAFF' ? 'Khu vực nhân viên' : 'Khu vực quản trị'} subtitle="Thông tin tài khoản đã xác thực" mobileSubtitle="Thông tin tài khoản đã xác thực" onUnavailable={notice.showUpcoming} onBook={notice.book}>
    <section className="account-form" aria-label="Tài khoản đã xác thực">
      <Heading level={2}>Xin chào, {user.ho_ten}</Heading><Text as="p">{user.email}</Text><Text as="p">Vai trò: {role === 'STAFF' ? 'Nhân viên' : 'Quản trị'}</Text>
      <nav className="account-links" aria-label="Chức năng hiện có">
        {role === 'ADMIN' && <a href="/quan-tri/tai-khoan">Quản trị tài khoản</a>}
        <a href="/ho-so">Hồ sơ của tôi</a><a href="/">Trang chủ</a><a href="/dich-vu">Dịch vụ</a><a href="/goi-lieu-trinh">Gói liệu trình</a>
      </nav>
      <LogoutButton />
    </section>
  </AccountLayout><FeatureNotice dialogRef={notice.dialogRef} message={notice.message} /></>;
}
