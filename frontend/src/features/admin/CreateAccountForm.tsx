import { useState } from 'react';
import type { FormEvent } from 'react';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AccountField } from '../auth/AccountField';
import { focusFirstError } from '../auth/focusFirstError';
import type { FormErrors } from '../auth/validation';
import { AdminSelectField } from './AdminSelectField';
import { accountRoles, roleLabels, validateNewAccount } from './accounts';
import type { AccountRole, NewAccountValues } from './accounts';

type CreateAccountFormProps = {
  busy: boolean;
  serverError: string;
  onCreate: (values: NewAccountValues) => void;
  onCancel: () => void;
};

const emptyAccount: NewAccountValues = { fullName: '', email: '', phone: '', password: '', role: 'STAFF' };

export function CreateAccountForm({ busy, serverError, onCreate, onCancel }: CreateAccountFormProps) {
  const [values, setValues] = useState<NewAccountValues>(emptyAccount);
  const [errors, setErrors] = useState<FormErrors<NewAccountValues>>({});

  function change<Field extends keyof NewAccountValues>(name: Field, value: NewAccountValues[Field]) {
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const validation = validateNewAccount(values);
    setErrors(validation);
    if (Object.keys(validation).length) { focusFirstError(event.currentTarget, validation); return; }
    onCreate(values);
  }

  return (
    <form className="admin-form" onSubmit={submit} noValidate>
      <AccountField id="new-account-name" name="fullName" label="Họ tên" value={values.fullName} autoComplete="off" disabled={busy} error={errors.fullName} onChange={value => change('fullName', value)} />
      <AccountField id="new-account-email" name="email" label="Email" type="email" value={values.email} autoComplete="off" disabled={busy} error={errors.email} onChange={value => change('email', value)} />
      <AccountField id="new-account-phone" name="phone" label="Số điện thoại (không bắt buộc)" type="tel" value={values.phone} autoComplete="off" disabled={busy} required={false} error={errors.phone} onChange={value => change('phone', value)} />
      <AccountField id="new-account-password" name="password" label="Mật khẩu tạm" type="password" value={values.password} autoComplete="new-password" disabled={busy} error={errors.password} onChange={value => change('password', value)} />
      <AdminSelectField id="new-account-role" name="role" label="Vai trò" value={values.role} disabled={busy} error={errors.role} options={accountRoles.map(role => ({ value: role, label: roleLabels[role] }))} onChange={value => change('role', value as AccountRole)} />
      {Object.values(errors).some(Boolean) && <Text as="p" className="account-form-error" role="alert">Vui lòng kiểm tra các trường thông tin được đánh dấu.</Text>}
      {serverError && <Text as="p" className="account-form-error" role="alert">{serverError}</Text>}
      <div className="admin-dialog-actions">
        <button className="admin-secondary-button" type="button" disabled={busy} onClick={onCancel}>Hủy</button>
        <Button className="spa-button" label={busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'} isDisabled={busy} variant="primary" type="submit" />
      </div>
    </form>
  );
}
