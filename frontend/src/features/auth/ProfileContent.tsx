import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Pencil } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AccountField } from './AccountField';
import { changePassword, updateProfile } from './auth.api';
import type { AccountUser, UserRole } from './auth.api';
import { focusFirstError } from './focusFirstError';
import { profileUpdateFailure, resolveChangePasswordFailure } from './profileErrors';
import {
  buildProfileUpdatePatch,
  validateChangePassword,
  validateProfileEdit,
} from './validation';
import type {
  ChangePasswordValues,
  FormErrors,
  ProfileEditValues,
} from './validation';
import '../../styles/profile.css';

const roleLabels: Record<UserRole, string> = {
  CUSTOMER: 'Khách hàng',
  STAFF: 'Nhân viên',
  ADMIN: 'Quản trị viên',
};

const emptyPasswordValues: ChangePasswordValues = {
  currentPassword: '',
  password: '',
  confirmPassword: '',
};

type ProfileContentProps = {
  user: AccountUser;
  onUserUpdated: (updated: AccountUser) => void;
};

/**
 * Shared profile management content rendered inside CustomerAccountLayout, StaffLayout, or AdminLayout.
 * Keeps `draft` isolated while `editing` is true so background window-focus reloads in AuthContext never wipe user input.
 */
export function ProfileContent({ user, onUserUpdated }: ProfileContentProps) {
  const { restore, unauthorized } = useAuth();

  // Block 1 — Personal Information state
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileEditValues>(() => ({
    fullName: user.ho_ten,
    phone: user.sdt ?? '',
  }));
  const [profileErrors, setProfileErrors] = useState<FormErrors<ProfileEditValues>>({});
  const [profileFailure, setProfileFailure] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const profileBusy = useRef(false);

  // Block 2 — Change Password state
  const [passwordValues, setPasswordValues] = useState<ChangePasswordValues>(emptyPasswordValues);
  const [passwordErrors, setPasswordErrors] = useState<FormErrors<ChangePasswordValues>>({});
  const [passwordFailure, setPasswordFailure] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const passwordBusy = useRef(false);

  const patch = buildProfileUpdatePatch(user, draft);
  const hasProfileChanges = Object.keys(patch).length > 0;

  function startEditing() {
    setDraft({
      fullName: user.ho_ten,
      phone: user.sdt ?? '',
    });
    setProfileErrors({});
    setProfileFailure('');
    setProfileSuccess('');
    setEditing(true);
  }

  function cancelEditing() {
    if (profileBusy.current) return;
    setDraft({
      fullName: user.ho_ten,
      phone: user.sdt ?? '',
    });
    setProfileErrors({});
    setProfileFailure('');
    setEditing(false);
  }

  function changeDraft(field: keyof ProfileEditValues, value: string) {
    setDraft(previous => ({ ...previous, [field]: value }));
    setProfileErrors(previous => ({ ...previous, [field]: undefined }));
    setProfileFailure('');
  }

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || profileBusy.current) return;

    const validation = validateProfileEdit(draft, user.role);
    setProfileErrors(validation);
    if (Object.keys(validation).length > 0) {
      focusFirstError(event.currentTarget, validation);
      return;
    }

    const nextPatch = buildProfileUpdatePatch(user, draft);
    if (Object.keys(nextPatch).length === 0) return;

    profileBusy.current = true;
    setSavingProfile(true);
    setProfileFailure('');
    setProfileSuccess('');
    try {
      const updated = await updateProfile(nextPatch);
      onUserUpdated(updated);
      setEditing(false);
      setProfileSuccess('Đã cập nhật thông tin cá nhân.');
      void restore({ background: true });
    } catch (error) {
      const outcome = profileUpdateFailure(error);
      if (outcome.sessionExpired) {
        unauthorized();
        return;
      }
      if (outcome.forbidden) {
        void restore({ background: true });
      }
      setProfileFailure(outcome.message);
    } finally {
      profileBusy.current = false;
      setSavingProfile(false);
    }
  }

  function changePasswordField(field: keyof ChangePasswordValues, value: string) {
    setPasswordValues(previous => ({ ...previous, [field]: value }));
    setPasswordErrors(previous => ({ ...previous, [field]: undefined }));
    setPasswordFailure('');
    setPasswordSuccess('');
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordBusy.current) return;

    const validation = validateChangePassword(passwordValues);
    setPasswordErrors(validation);
    if (Object.keys(validation).length > 0) {
      focusFirstError(event.currentTarget, validation);
      return;
    }

    passwordBusy.current = true;
    setSavingPassword(true);
    setPasswordFailure('');
    setPasswordSuccess('');
    try {
      await changePassword({
        currentPassword: passwordValues.currentPassword,
        newPassword: passwordValues.password,
      });
      setPasswordValues(emptyPasswordValues);
      setPasswordSuccess('Đã đổi mật khẩu thành công.');
    } catch (error) {
      setPasswordValues(emptyPasswordValues);
      const outcome = await resolveChangePasswordFailure(error);
      if (outcome.sessionExpired) {
        unauthorized();
        return;
      }
      setPasswordFailure(outcome.message);
    } finally {
      passwordBusy.current = false;
      setSavingPassword(false);
    }
  }

  return (
    <div className="profile-workspace">
      <form
        className="profile-card"
        aria-label="Thông tin cá nhân"
        onSubmit={submitProfile}
        aria-busy={savingProfile}
        noValidate
      >
        <div className="profile-card-header">
          <div className="profile-card-heading">
            <Heading level={2} className="profile-card-title">Thông tin cá nhân</Heading>
            <Text as="p" className="profile-card-description">
              Quản lý họ tên và số điện thoại liên hệ của tài khoản.
            </Text>
          </div>
          {!editing && (
            <button type="button" className="profile-btn-secondary" onClick={startEditing}>
              <Pencil size={15} aria-hidden="true" />
              <span>Chỉnh sửa</span>
            </button>
          )}
        </div>

        {profileSuccess && (
          <p className="profile-notice profile-notice-success" role="status">
            {profileSuccess}
          </p>
        )}

        {!editing ? (
          <div className="profile-facts">
            <div className="profile-fact-row">
              <span className="profile-fact-label">Họ tên</span>
              <p className="profile-fact-value">{user.ho_ten}</p>
            </div>
            <div className="profile-fact-row">
              <span className="profile-fact-label">Email</span>
              <p className="profile-fact-value">{user.email}</p>
              <p className="profile-readonly-note">Email không thể thay đổi.</p>
            </div>
            <div className="profile-fact-row">
              <span className="profile-fact-label">Số điện thoại</span>
              <p className={`profile-fact-value${user.sdt ? '' : ' profile-fact-muted'}`}>
                {user.sdt ?? 'Chưa cập nhật'}
              </p>
            </div>
            {user.role !== 'CUSTOMER' && (
              <div className="profile-fact-row">
                <span className="profile-fact-label">Vai trò</span>
                <div>
                  <span className="profile-role-badge">{roleLabels[user.role]}</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <AccountField
              disabled={savingProfile}
              id="profile-name"
              name="fullName"
              label="Họ tên"
              value={draft.fullName}
              placeholder="Nhập họ tên"
              autoComplete="name"
              error={profileErrors.fullName}
              onChange={value => changeDraft('fullName', value)}
            />

            <div className="profile-fact-row">
              <span className="profile-fact-label">Email</span>
              <p className="profile-fact-value">{user.email}</p>
              <p className="profile-readonly-note">Email không thể thay đổi.</p>
            </div>

            <AccountField
              disabled={savingProfile}
              id="profile-phone"
              name="phone"
              label={user.role === 'CUSTOMER' ? 'Số điện thoại' : 'Số điện thoại (tùy chọn)'}
              mobileLabel="Điện thoại"
              type="tel"
              value={draft.phone}
              placeholder={user.role === 'CUSTOMER' ? '09xxxxxxxx' : 'Để trống nếu chưa cập nhật'}
              autoComplete="tel"
              required={user.role === 'CUSTOMER'}
              error={profileErrors.phone}
              onChange={value => changeDraft('phone', value)}
            />

            {user.role !== 'CUSTOMER' && (
              <div className="profile-fact-row">
                <span className="profile-fact-label">Vai trò</span>
                <div>
                  <span className="profile-role-badge">{roleLabels[user.role]}</span>
                </div>
              </div>
            )}

            {Object.values(profileErrors).some(Boolean) && (
              <p className="profile-notice profile-notice-error" role="alert">
                Vui lòng kiểm tra các trường thông tin được đánh dấu.
              </p>
            )}

            {profileFailure && (
              <p className="profile-notice profile-notice-error" role="alert">
                {profileFailure}
              </p>
            )}

            <div className="profile-actions">
              <Button
                isDisabled={savingProfile || !hasProfileChanges}
                className="spa-button profile-submit-btn"
                label={savingProfile ? 'Đang lưu…' : 'Lưu'}
                variant="primary"
                type="submit"
              />
              <button
                type="button"
                className="profile-btn-secondary"
                disabled={savingProfile}
                onClick={cancelEditing}
              >
                Hủy
              </button>
            </div>
          </>
        )}
      </form>

      <form
        className="profile-card"
        aria-label="Đổi mật khẩu"
        onSubmit={submitPassword}
        aria-busy={savingPassword}
        noValidate
      >
        <div className="profile-card-heading">
          <Heading level={2} className="profile-card-title">Đổi mật khẩu</Heading>
          <Text as="p" className="profile-card-description">
            Mật khẩu mới cần ít nhất 8 ký tự, tối đa 72 byte UTF-8 và khác mật khẩu hiện tại.
          </Text>
        </div>

        <AccountField
          disabled={savingPassword}
          id="profile-current-password"
          name="currentPassword"
          label="Mật khẩu hiện tại"
          mobileLabel="Mật khẩu cũ"
          type="password"
          value={passwordValues.currentPassword}
          placeholder="••••••••"
          autoComplete="current-password"
          error={passwordErrors.currentPassword}
          onChange={value => changePasswordField('currentPassword', value)}
        />

        <AccountField
          disabled={savingPassword}
          id="profile-new-password"
          name="password"
          label="Mật khẩu mới"
          type="password"
          value={passwordValues.password}
          placeholder="••••••••"
          autoComplete="new-password"
          error={passwordErrors.password}
          onChange={value => changePasswordField('password', value)}
        />

        <AccountField
          disabled={savingPassword}
          id="profile-confirm-password"
          name="confirmPassword"
          label="Xác nhận mật khẩu mới"
          mobileLabel="Xác nhận"
          type="password"
          value={passwordValues.confirmPassword}
          placeholder="••••••••"
          autoComplete="new-password"
          error={passwordErrors.confirmPassword}
          onChange={value => changePasswordField('confirmPassword', value)}
        />

        {Object.values(passwordErrors).some(Boolean) && (
          <p className="profile-notice profile-notice-error" role="alert">
            Vui lòng kiểm tra các trường mật khẩu được đánh dấu.
          </p>
        )}

        {passwordFailure && (
          <p className="profile-notice profile-notice-error" role="alert">
            {passwordFailure}
          </p>
        )}

        {passwordSuccess && (
          <p className="profile-notice profile-notice-success" role="status">
            {passwordSuccess}
          </p>
        )}

        <div className="profile-actions">
          <Button
            isDisabled={savingPassword}
            className="spa-button profile-submit-btn"
            label={savingPassword ? 'Đang đổi mật khẩu…' : 'Đổi mật khẩu'}
            variant="primary"
            type="submit"
          />
        </div>
      </form>
    </div>
  );
}
