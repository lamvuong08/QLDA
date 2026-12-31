import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AccountLayout } from '../layouts/AccountLayout';
import { AccountField } from '../features/auth/AccountField';
import { validateLogin } from '../features/auth/validation';
import type { LoginValues, FormErrors } from '../features/auth/validation';
import { focusFirstError } from '../features/auth/focusFirstError';
import { useAuth } from '../context/AuthContext';
import { loginDestination } from '../features/auth/authorization';
import { ApiError } from '../services/apiClient';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { FeatureNotice } from '../components/FeatureNotice';
export function LoginPage() {
  const notice = useFeatureNotice();
  const { login, status, user } = useAuth();
  const [values, setValues] = useState<LoginValues>({ email: '', password: '' });
  const [errors, setErrors] = useState<FormErrors<LoginValues>>({}), [failure, setFailure] = useState(''), [pending, setPending] = useState(false);
  const busy = useRef(false);
  const params = new URLSearchParams(window.location.search), next = params.get('next');
  useEffect(() => { if (status === 'authenticated' && user) window.location.replace(loginDestination(next, user.role)); }, [status, user, next]);
  function change(name: keyof LoginValues, value: string) { setValues(previous => ({ ...previous, [name]: value })); setErrors(previous => ({ ...previous, [name]: undefined })); setFailure(''); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || status === 'loading') return;
    const validation = validateLogin(values); setErrors(validation);
    if (Object.keys(validation).length) { focusFirstError(event.currentTarget, validation); return; }
    busy.current = true; setPending(true); setFailure('');
    try { await login(values); }
    catch (error) {
      const code = error instanceof ApiError ? error.code : '';
      const http = error instanceof ApiError ? error.status : 0;
      setFailure(http === 401 ? 'Email hoặc mật khẩu không đúng, hoặc tài khoản không thể đăng nhập.' : http === 429 ? 'Bạn đã đăng nhập quá nhiều lần. Vui lòng chờ rồi thử lại.' : code === 'TIMEOUT' ? 'Chưa nhận được phản hồi kịp thời. Vui lòng thử lại.' : http === 403 ? 'Yêu cầu bảo vệ phiên không hợp lệ. Vui lòng thử lại.' : 'Chưa kết nối hoặc xác thực được với máy chủ. Vui lòng thử lại.');
    } finally { busy.current = false; setPending(false); setValues(previous => ({ ...previous, password: '' })); }
  }
  function links(className: string) { return <nav className={`account-links ${className}`} aria-label="Hỗ trợ đăng nhập"><a href="/quen-mat-khau">Quên mật khẩu?</a><span aria-hidden="true">·</span><a href="/dang-ky"><span className="account-desktop-only">Tạo tài khoản</span><span className="account-mobile-only">Đăng ký</span></a></nav>; }
  return <><AccountLayout kind="login" title="Đăng nhập" subtitle="Hệ thống tự điều hướng theo vai trò được cấp." mobileSubtitle="Đăng nhập theo vai trò được cấp." onUnavailable={notice.showUpcoming} onBook={notice.book}>
    <form className="account-form" aria-label="Đăng nhập" onSubmit={submit} aria-busy={pending} noValidate>
      <Heading level={2} className="account-card-title account-desktop-only">Chào mừng trở lại</Heading><Text as="p" className="account-card-description account-desktop-only">Đăng nhập bằng tài khoản đã đăng ký</Text>
      <AccountField disabled={pending} id="login-email" name="email" label="Email" type="email" value={values.email} placeholder="an@example.com" autoComplete="username" error={errors.email} onChange={value => change('email', value)} />
      <AccountField disabled={pending} id="login-password" name="password" label="Mật khẩu" type="password" value={values.password} placeholder="••••••••" autoComplete="current-password" error={errors.password} onChange={value => change('password', value)} />
      {Object.values(errors).some(Boolean) && <Text as="p" className="account-form-error" role="alert">Vui lòng kiểm tra các trường thông tin được đánh dấu.</Text>}
      {failure && <Text as="p" className="account-form-error" role="alert">{failure}</Text>}
      {status === 'loading' && <Text as="p" role="status">Đang kiểm tra phiên đăng nhập…</Text>}
      <Button isDisabled={pending || status === 'loading'} className="spa-button account-submit" label={pending ? 'Đang đăng nhập…' : 'Đăng nhập'} variant="primary" type="submit" />{links('account-mobile-only')}
    </form>{links('account-desktop-only')}
    {params.get('registered') === 'success' && <Text as="p" className="account-status" role="status">Đăng ký tài khoản thành công. Bạn có thể đăng nhập bằng tài khoản vừa tạo.</Text>}
    {params.get('reset') === 'success' && <Text as="p" className="account-status" role="status">Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.</Text>}
    {next && <Text as="p" className="account-status" role="status">Vui lòng đăng nhập để tiếp tục.</Text>}
  </AccountLayout><FeatureNotice dialogRef={notice.dialogRef} message={notice.message} /></>;
}
