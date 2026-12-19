import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Selector } from '@astryxdesign/core/Selector';
import { AccountField } from '../auth/AccountField';
import { focusFirstError } from '../auth/focusFirstError';
import type { FormErrors } from '../auth/validation';
import { accountRoles, roleLabels, statusLabel, validateAccountEdit } from './accounts';
import type { EditAccountValues, AccountRole, AdminAccount } from './accounts';

type EditAccessFormProps = { accounts: AdminAccount[]; actorId: number; account: AdminAccount; onSave: (values: EditAccountValues) => void; onCancel: () => void };

const roleOptions = accountRoles.map(role => ({ value: role, label: role === 'ADMIN' ? 'Quản trị viên' : roleLabels[role] }));

export default function EditAccessForm({ accounts, actorId, account, onSave, onCancel }: EditAccessFormProps) {
  const roleRef = useRef<HTMLButtonElement>(null);
  const [values, setValues] = useState<EditAccountValues>({ fullName: account.fullName, email: account.email, role: account.role });
  const [errors, setErrors] = useState<FormErrors<EditAccountValues>>({});
  const [message, setMessage] = useState<string>();

  function change<Field extends keyof EditAccountValues>(name: Field, value: EditAccountValues[Field]) {
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
    setMessage(undefined);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { fields, message } = validateAccountEdit(accounts, actorId, account, values);
    setErrors(fields);
    setMessage(message);
    const [firstInvalid] = Object.keys(fields);
    if (firstInvalid) {
      if (firstInvalid === 'role') roleRef.current?.focus();
      else focusFirstError(event.currentTarget, fields);
      return;
    }
    if (message) return;
    onSave(values);
  }

  return (
    <form className="admin-form" onSubmit={submit} noValidate>
      <div className="admin-edit-status">
        <Text as="p">Trạng thái hiện tại</Text>
        <Badge variant={account.active ? 'success' : 'error'} label={statusLabel(account.active)} />
      </div>
      <AccountField id="edit-account-name" name="fullName" label="Họ tên" value={values.fullName} autoComplete="off" error={errors.fullName} onChange={value => change('fullName', value)} />
      <AccountField id="edit-account-email" name="email" label="Email" type="email" value={values.email} autoComplete="off" error={errors.email} onChange={value => change('email', value)} />
      <Selector
        ref={roleRef}
        label="Vai trò"
        htmlName="role"
        value={values.role}
        options={roleOptions}
        status={errors.role ? { type: 'error', message: errors.role } : undefined}
        statusVariant="detached"
        controlClassName="admin-edit-role-control"
        width="100%"
        onChange={value => {
          if (value !== null) change('role', value as AccountRole);
        }}
      />
      {message && <Text as="p" className="account-form-error" role="alert">{message}</Text>}
      <div className="admin-dialog-actions">
        <button className="admin-secondary-button" type="button" onClick={onCancel}>Hủy</button>
        <Button className="spa-button" label="Lưu thay đổi" variant="primary" type="submit" />
      </div>
    </form>
  );
}
