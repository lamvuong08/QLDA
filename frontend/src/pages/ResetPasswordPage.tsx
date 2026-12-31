import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { FeatureNotice } from '../components/FeatureNotice';
import { AccountField } from '../features/auth/AccountField';
import { resetPassword } from '../features/auth/auth.api';
import { focusFirstError } from '../features/auth/focusFirstError';
import { isValidResetToken, resetPasswordFailure } from '../features/auth/passwordRecovery';
import { validateResetPassword } from '../features/auth/validation';
import type { FormErrors, ResetPasswordValues } from '../features/auth/validation';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AccountLayout } from '../layouts/AccountLayout';

const emptyValues: ResetPasswordValues = { password: '', confirmPassword: '' };

export function ResetPasswordPage() {
  const notice = useFeatureNotice();
  const busy = useRef(false);
  // Read token only in memory; never render, log, or persist it to Web Storage.
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token'));
  const validFormat = isValidResetToken(token);

  const [values, setValues] = useState<ResetPasswordValues>(emptyValues);
  const [errors, setErrors] = useState<FormErrors<ResetPasswordValues>>({});
  const [failure, setFailure] = useState('');
  const [tokenInvalidated, setTokenInvalidated] = useState(false);
  const [pending, setPending] = useState(false);

  function change(name: keyof ResetPasswordValues, value: string) {
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
    setFailure('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || !validFormat || tokenInvalidated) return;
    const validation = validateResetPassword(values);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      focusFirstError(event.currentTarget, validation);
      return;
    }
    busy.current = true;
    setPending(true);
    setFailure('');
    try {
      await resetPassword(token, values.password);
      window.location.replace('/dang-nhap?reset=success');
    } catch (error) {
      const outcome = resetPasswordFailure(error);
      setValues(emptyValues);
      setFailure(outcome.message);
      if (outcome.invalidToken) setTokenInvalidated(true);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const invalidLinkMessage = tokenInvalidated
    ? failure
    : 'Liên kết đặt lại mật khẩu không hợp lệ hoặc bị thiếu mã xác thực. Vui lòng yêu cầu gửi liên kết mới.';

  return (
    <>
      <AccountLayout
        kind="login"
        title="Đặt lại mật khẩu"
        subtitle="Thiết lập mật khẩu mới cho tài khoản của bạn."
        mobileSubtitle="Thiết lập mật khẩu mới."
        onUnavailable={notice.showUpcoming}
        onBook={notice.book}
      >
        {!validFormat || tokenInvalidated ? (
          <Stack className="account-form">
            <Heading level={2} className="account-card-title">Liên kết không hợp lệ</Heading>
            <Text as="p" className="account-form-error" role="alert">
              {invalidLinkMessage}
            </Text>
            <Button
              className="spa-button account-submit"
              label="Yêu cầu liên kết mới"
              variant="primary"
              href="/quen-mat-khau"
            />
          </Stack>
        ) : (
          <form className="account-form" aria-label="Đặt lại mật khẩu" onSubmit={submit} aria-busy={pending} noValidate>
            <Heading level={2} className="account-card-title account-desktop-only">Tạo mật khẩu mới</Heading>
            <Text as="p" className="account-card-description account-desktop-only">
              Mật khẩu cần ít nhất 8 ký tự và tối đa 72 byte UTF-8
            </Text>
            <AccountField
              disabled={pending}
              id="reset-password"
              name="password"
              label="Mật khẩu mới"
              type="password"
              value={values.password}
              placeholder="••••••••"
              autoComplete="new-password"
              error={errors.password}
              onChange={value => change('password', value)}
            />
            <AccountField
              disabled={pending}
              id="reset-confirm"
              name="confirmPassword"
              label="Xác nhận mật khẩu mới"
              mobileLabel="Xác nhận"
              type="password"
              value={values.confirmPassword}
              placeholder="••••••••"
              autoComplete="new-password"
              error={errors.confirmPassword}
              onChange={value => change('confirmPassword', value)}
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
              label={pending ? 'Đang cập nhật mật khẩu…' : 'Đặt lại mật khẩu'}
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
