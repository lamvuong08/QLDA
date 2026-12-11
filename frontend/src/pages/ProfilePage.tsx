import { useState } from 'react';
import type { FormEvent } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AccountLayout } from '../layouts/AccountLayout';
import { AccountField } from '../features/auth/AccountField';
import { normalizePhone, validateProfile } from '../features/auth/validation';
import type { ProfileValues, FormErrors } from '../features/auth/validation';
import { focusFirstError } from '../features/auth/focusFirstError';
import { useDemoSession } from '../context/DemoSessionContext';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { FeatureNotice } from '../components/FeatureNotice';

export function ProfilePage({ profile }: { profile: ProfileValues }) {
  const notice = useFeatureNotice();
  const { saveProfile, endDemo } = useDemoSession();
  const [values, setValues] = useState(profile);
  const [errors, setErrors] = useState<FormErrors<ProfileValues>>({});
  const [status, setStatus] = useState('');
  const [failure, setFailure] = useState('');

  function change(name: keyof ProfileValues, value: string) {
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
    setStatus('');
    setFailure('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateProfile(values);
    setErrors(validation);
    setStatus('');
    if (Object.keys(validation).length) { focusFirstError(event.currentTarget, validation); return; }
    const normalized = { fullName: values.fullName.trim(), email: values.email.trim().toLowerCase(), phone: normalizePhone(values.phone) };
    if (saveProfile(normalized)) { setValues(normalized); setFailure(''); setStatus('Đã lưu thay đổi cho hồ sơ minh họa trong phiên này.'); }
    else setFailure('Không thể lưu hồ sơ minh họa. Vui lòng kiểm tra quyền lưu dữ liệu của trình duyệt rồi thử lại.');
  }

  return (
    <>
      <AccountLayout kind="profile" title="Hồ sơ cá nhân" subtitle="Quản lý thông tin liên hệ và tài khoản." mobileSubtitle="Cập nhật tài khoản của bạn." onUnavailable={notice.showUpcoming} onBook={notice.book}>
        <form className="account-form" aria-label="Thông tin cá nhân" onSubmit={submit} noValidate>
          <Heading level={2} className="account-card-title account-desktop-only">Thông tin của bạn</Heading>
          <Text as="p" className="account-card-description account-desktop-only">Chỉ hiển thị thông tin tài khoản của chính bạn.</Text>
          <AccountField id="profile-name" name="fullName" label="Họ tên" value={values.fullName} autoComplete="name" error={errors.fullName} onChange={value => change('fullName', value)} />
          <AccountField id="profile-email" name="email" label="Email" type="email" value={values.email} autoComplete="email" error={errors.email} onChange={value => change('email', value)} />
          <AccountField id="profile-phone" name="phone" label="Số điện thoại" mobileLabel="Điện thoại" type="tel" value={values.phone} autoComplete="tel" error={errors.phone} onChange={value => change('phone', value)} />
          {Object.values(errors).some(Boolean) && <Text as="p" className="account-form-error" role="alert">Vui lòng kiểm tra các trường thông tin được đánh dấu.</Text>}
          {failure && <Text as="p" className="account-form-error" role="alert">{failure}</Text>}
          <Button className="spa-button account-submit" label="Lưu thay đổi" variant="primary" type="submit" />
          <button className="account-change-link account-mobile-only" type="button" onClick={() => notice.showUpcoming('Đổi mật khẩu')}>Đổi mật khẩu</button>
        </form>
        <Button className="spa-button account-desktop-only" label="Đổi mật khẩu" variant="primary" onClick={() => notice.showUpcoming('Đổi mật khẩu')} />
        {status && <Text as="p" className="account-status" role="status">{status}</Text>}
        <button className="account-exit-demo" type="button" onClick={() => {
          if (!endDemo()) { setStatus(''); setFailure('Không thể xóa phiên minh họa. Vui lòng kiểm tra quyền lưu dữ liệu của trình duyệt rồi thử lại.'); }
        }}>Đăng xuất phiên minh họa</button>
      </AccountLayout>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
