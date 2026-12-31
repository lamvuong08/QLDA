import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { FeatureNotice } from '../components/FeatureNotice';
import { AccountField } from '../features/auth/AccountField';
import { requestPasswordReset } from '../features/auth/auth.api';
import { focusFirstError } from '../features/auth/focusFirstError';
import { forgotPasswordFailure } from '../features/auth/passwordRecovery';
import { validateForgotPassword } from '../features/auth/validation';
import type { ForgotPasswordValues, FormErrors } from '../features/auth/validation';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AccountLayout } from '../layouts/AccountLayout';

export function ForgotPasswordPage() {
  const notice = useFeatureNotice();
  const busy = useRef(false);
  const [values, setValues] = useState<ForgotPasswordValues>({ email: '' });
  const [errors, setErrors] = useState<FormErrors<ForgotPasswordValues>>({});
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  function changeEmail(email: string) {
    setValues({ email });
    setErrors({});
    setFailure('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || sent) return;
    const validation = validateForgotPassword(values);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      focusFirstError(event.currentTarget, validation);
      return;
    }
    busy.current = true;
    setPending(true);
    setFailure('');
    try {
      await requestPasswordReset(values.email);
      setErrors({});
      setSent(true);
    } catch (error) {
      setFailure(forgotPasswordFailure(error).message);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <AccountLayout
        kind="login"
        title="Quên mật khẩu"
        subtitle="Nhập email đăng ký để nhận liên kết đặt lại mật khẩu."
        mobileSubtitle="Nhập email để nhận liên kết khôi phục."
        onUnavailable={notice.showUpcoming}
        onBook={notice.book}
      >
        {sent ? (
          <Stack className="account-form" role="status">
            <Heading level={2} className="account-card-title">Kiểm tra hộp thư của bạn</Heading>
            <Text as="p" className="account-status">
              Nếu email này thuộc một tài khoản đang hoạt động, bạn sẽ nhận được liên kết đặt lại mật khẩu. Hãy kiểm tra cả thư mục Spam.
            </Text>
          </Stack>
        ) : (
          <form className="account-form" aria-label="Quên mật khẩu" onSubmit={submit} aria-busy={pending} noValidate>
            <Heading level={2} className="account-card-title account-desktop-only">Khôi phục mật khẩu</Heading>
            <Text as="p" className="account-card-description account-desktop-only">
              Nhập địa chỉ email để nhận hướng dẫn đặt lại mật khẩu
            </Text>
            <AccountField
              disabled={pending}
              id="forgot-email"
              name="email"
              label="Email"
              type="email"
              value={values.email}
              placeholder="an@example.com"
              autoComplete="email"
              error={errors.email}
              onChange={changeEmail}
            />
            {Object.values(errors).some(Boolean) && (
              <Text as="p" className="account-form-error" role="alert">
                Vui lòng kiểm tra các trường thông tin được đánh dấu.
              </Text>
            )}
            {failure && (
              <Text as="p" className="account-form-error" role="alert">
                {failure}
              </Text>
            )}
            <Button
              isDisabled={pending}
              className="spa-button account-submit"
              label={pending ? 'Đang gửi liên kết…' : 'Gửi liên kết khôi phục'}
              variant="primary"
              type="submit"
            />
          </form>
        )}
        <nav className="account-links" aria-label="Điều hướng đăng nhập">
          <a href="/dang-nhap">Quay lại đăng nhập</a>
        </nav>
      </AccountLayout>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
