import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AccountLayout } from '../layouts/AccountLayout';
import { AccountField } from '../features/auth/AccountField';
import { createRegistrationSubmission } from '../features/auth/registration';
import type { RegisterValues, FormErrors } from '../features/auth/validation';
import { focusFirstError } from '../features/auth/focusFirstError';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { FeatureNotice } from '../components/FeatureNotice';

const emptyValues: RegisterValues = { fullName: '', email: '', phone: '', password: '', confirmPassword: '' };

export function RegisterPage() {
  const notice = useFeatureNotice();
  const [values, setValues] = useState(emptyValues);
  const [errors, setErrors] = useState<FormErrors<RegisterValues>>({});

  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState('');
  const [success, setSuccess] = useState<{ message: string; redirectTo: string } | null>(null);
  const [submitRegistration] = useState(() => createRegistrationSubmission(undefined, setPending));
  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => window.location.assign(success.redirectTo), 1200);
    return () => window.clearTimeout(timer);
  }, [success]);

  function change(name: keyof RegisterValues, value: string) {
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
    setFailure('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFailure('');
    const result = await submitRegistration(values);
    if (result.kind === 'busy') return;
    if (result.kind === 'validation' || result.kind === 'failure') {
      setErrors(result.errors);
      if (result.kind === 'failure') {
        setFailure(result.message);
        setValues(previous => ({ ...previous, password: '', confirmPassword: '' }));
      }
      window.requestAnimationFrame(() => focusFirstError(form, result.errors));
      return;
    }
    setErrors({});
    setValues(emptyValues);
    setSuccess(result);
  }

  return (
    <>
      <AccountLayout mode="live" kind="register" title="Đăng ký tài khoản" mobileTitle="Đăng ký" subtitle="Tạo tài khoản khách hàng" mobileSubtitle="Tạo tài khoản khách hàng." onUnavailable={notice.showUpcoming} onBook={notice.book}>
        <form className="account-form" aria-label="Đăng ký tài khoản" onSubmit={submit} aria-busy={pending} noValidate>
          <Heading level={2} className="account-card-title account-desktop-only">Chào mừng bạn</Heading>
          <Text as="p" className="account-card-description account-desktop-only">Tài khoản khách hàng mới</Text>
          <AccountField disabled={pending || Boolean(success)} id="register-name" name="fullName" label="Họ tên" value={values.fullName} placeholder="Nguyễn An" autoComplete="name" error={errors.fullName} onChange={value => change('fullName', value)} />
          <AccountField disabled={pending || Boolean(success)} id="register-email" name="email" label="Email" type="email" value={values.email} placeholder="an@example.com" autoComplete="email" error={errors.email} onChange={value => change('email', value)} />
          <AccountField disabled={pending || Boolean(success)} id="register-phone" name="phone" label="Số điện thoại" mobileLabel="Điện thoại" type="tel" value={values.phone} placeholder="09xx xxx xxx" autoComplete="tel" error={errors.phone} onChange={value => change('phone', value)} />
          <AccountField disabled={pending || Boolean(success)} id="register-password" name="password" label="Mật khẩu" type="password" value={values.password} placeholder="••••••••" autoComplete="new-password" error={errors.password} onChange={value => change('password', value)} />
          <AccountField disabled={pending || Boolean(success)} id="register-confirm" name="confirmPassword" label="Xác nhận mật khẩu" mobileLabel="Xác nhận" type="password" value={values.confirmPassword} placeholder="••••••••" autoComplete="new-password" error={errors.confirmPassword} onChange={value => change('confirmPassword', value)} />
          {Object.values(errors).some(Boolean) && <Text as="p" className="account-form-error" role="alert">Vui lòng kiểm tra các trường thông tin được đánh dấu.</Text>}
          {failure && <Text as="p" className="account-form-error" role="alert">{failure}</Text>}
          {success && <Text as="p" className="account-status" role="status">{success.message}. Đang chuyển đến trang đăng nhập… <a href={success.redirectTo}>Tiếp tục đăng nhập</a></Text>}
          <Button isDisabled={pending || Boolean(success)} className="spa-button account-submit" label={pending ? 'Đang đăng ký…' : 'Đăng ký'} variant="primary" type="submit" />
        </form>
        <nav className="account-links" aria-label="Đã có tài khoản"><a href="/dang-nhap">Đã có tài khoản? Đăng nhập</a></nav>
      </AccountLayout>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
