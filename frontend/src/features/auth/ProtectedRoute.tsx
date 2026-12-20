import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useAuth } from '../../context/AuthContext';
import { canAccess, roleHome } from './authorization';
import type { AccountUser, UserRole } from './auth.api';
import { AccountLayout } from '../../layouts/AccountLayout';
import { useFeatureNotice } from '../../hooks/useFeatureNotice';
import { FeatureNotice } from '../../components/FeatureNotice';

export function AuthMessage({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  const notice = useFeatureNotice();
  return <><AccountLayout kind="profile" title={title} subtitle={message} mobileSubtitle={message} onUnavailable={notice.showUpcoming} onBook={notice.book}>{action}</AccountLayout><FeatureNotice dialogRef={notice.dialogRef} message={notice.message} /></>;
}
export function ForbiddenPage({ role }: { role: UserRole }) {
  return <AuthMessage title="Không có quyền truy cập" message="Tài khoản của bạn không được phép mở khu vực này." action={<Button className="spa-button" label="Về khu vực của tôi" href={roleHome(role)} />} />;
}
export function ProtectedRoute({ roles, children }: { roles?: readonly UserRole[]; children: (user: AccountUser) => ReactNode }) {
  const { status, user, error, restore } = useAuth();
  useEffect(() => {
    if (status === 'anonymous') window.location.replace('/dang-nhap?next=' + encodeURIComponent(window.location.pathname + window.location.search));
  }, [status]);
  if (status === 'loading') return <AuthMessage title="Đang kiểm tra phiên đăng nhập" message="Vui lòng chờ trong giây lát." />;
  if (status === 'error') return <AuthMessage title="Chưa kiểm tra được tài khoản" message={error} action={<Button className="spa-button" label="Thử lại" onClick={() => void restore()} />} />;
  if (status !== 'authenticated' || !user) return null;
  return canAccess(user.role, roles) ? children(user) : <ForbiddenPage role={user.role} />;
}
