import { useState } from 'react';
import type { FormEvent } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AccountLayout } from '../layouts/AccountLayout';
import { AccountField } from '../features/auth/AccountField';
import { validateLogin } from '../features/auth/validation';
import type { LoginValues, FormErrors } from '../features/auth/validation';
import { focusFirstError } from '../features/auth/focusFirstError';
import { useDemoSession } from '../context/DemoSessionContext';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { FeatureNotice } from '../components/FeatureNotice';

export function LoginPage() {
  const notice = useFeatureNotice();
  const { startDemo } = useDemoSession();
  const [values, setValues] = useState<LoginValues>({ email: '', password: '' });
  const [errors, setErrors] = useState<FormErrors<LoginValues>>({});
  const [failure, setFailure] = useState('');
  const params = new URLSearchParams(window.location.search);

  function change(name: keyof LoginValues, value: string) {
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
    setFailure('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!import.meta.env.DEV) { setFailure('Đăng nhập chưa sẵn sàng. Vui lòng chờ hoàn tất tích hợp tài khoản.'); return; }
    const validation = validateLogin(values);
    setErrors(validation);
    if (Object.keys(validation).length) { focusFirstError(event.currentTarget, validation); return; }
    const opened = startDemo(values.email);
    setValues(previous => ({ ...previous, password: '' }));
    if (opened) window.location.assign('/ho-so');
    else setFailure('Không thể lưu phiên minh họa. Vui lòng kiểm tra quyền lưu dữ liệu của trình duyệt rồi thử lại.');
  }

  function links(className: string) {
    return <nav className={`account-links ${className}`} aria-label="Hỗ trợ đăng nhập"><button type="button" onClick={() => notice.showUpcoming('Quên mật khẩu')}>Quên mật khẩu?</button><span aria-hidden="true">·</span><a href="/dang-ky"><span className="account-desktop-only">Tạo tài khoản</span><span className="account-mobile-only">Đăng ký</span></a></nav>;
  }

  return (
    <>
      <AccountLayout kind="login" title="Đăng nhập" subtitle="Hệ thống tự điều hướng theo vai trò được cấp." mobileSubtitle="Đăng nhập theo vai trò được cấp." onUnavailable={notice.showUpcoming} onBook={notice.book}>
        <form className="account-form" aria-label="Đăng nhập" onSubmit={submit} noValidate>
          <Heading level={2} className="account-card-title account-desktop-only">Chào mừng trở lại</Heading>
          <Text as="p" className="account-card-description account-desktop-only">Đăng nhập bằng tài khoản đã đăng ký</Text>
          <AccountField id="login-email" name="email" label="Email" type="email" value={values.email} placeholder="an@example.com" autoComplete="username" error={errors.email} onChange={value => change('email', value)} />
          <AccountField id="login-password" name="password" label="Mật khẩu" type="password" value={values.password} placeholder="••••••••" autoComplete="current-password" error={errors.password} onChange={value => change('password', value)} />
          {Object.values(errors).some(Boolean) && <Text as="p" className="account-form-error" role="alert">Vui lòng kiểm tra các trường thông tin được đánh dấu.</Text>}
          {failure && <Text as="p" className="account-form-error" role="alert">{failure}</Text>}
          <Button isDisabled={!import.meta.env.DEV} className="spa-button account-submit" label="Đăng nhập" variant="primary" type="submit" />
          {links('account-mobile-only')}
        </form>
        {links('account-desktop-only')}
        {params.get('registered') === 'success' && <Text as="p" className="account-status" role="status">Đăng ký tài khoản thành công.{import.meta.env.DEV ? ' Đăng nhập hiện vẫn là minh họa, chưa xác thực tài khoản vừa tạo; không dùng mật khẩu thật tại đây.' : ' Chức năng đăng nhập sẽ sẵn sàng sau khi hoàn tất tích hợp.'}</Text>}
        {params.get('registered') === 'demo' && <Text as="p" className="account-status" role="status">Biểu mẫu đăng ký đã hợp lệ trong bản minh họa. Chưa tạo tài khoản thực tế.</Text>}
        {params.get('next') === '/ho-so' && <Text as="p" className="account-status" role="status">Vui lòng vào phiên minh họa trước khi xem hồ sơ cá nhân.</Text>}
      </AccountLayout>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
