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

type EditAccessFormProps = {
  actorId: number;
  account: AdminAccount;
  busy: boolean;
  serverError: string;
  onSave: (values: EditAccountValues) => void;
  onCancel: () => void;
};

const roleOptions = accountRoles.map(role => ({ value: role, label: role === 'ADMIN' ? 'Quản trị viên' : roleLabels[role] }));

export default function EditAccessForm({ actorId, account, busy, serverError, onSave, onCancel }: EditAccessFormProps) {
  const roleRef = useRef<HTMLButtonElement>(null);
  const [values, setValues] = useState<EditAccountValues>({ fullName: account.fullName, phone: account.phone ?? '', role: account.role });
  const [errors, setErrors] = useState<FormErrors<EditAccountValues>>({});

  function change<Field extends keyof EditAccountValues>(name: Field, value: EditAccountValues[Field]) {
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = validateAccountEdit(values);
    setErrors(fields);
    const [firstInvalid] = Object.keys(fields);
    if (firstInvalid) {
      if (firstInvalid === 'role') roleRef.current?.focus();
      else focusFirstError(event.currentTarget, fields);
      return;
    }
    onSave(values);
  }

  return (
    <form className="admin-form" onSubmit={submit} noValidate>
      <div className="admin-edit-status">
        <Text as="p">Trạng thái hiện tại</Text>
        <Badge variant={account.active ? 'success' : 'error'} label={statusLabel(account.active)} />
      </div>
      <AccountField id="edit-account-name" name="fullName" label="Họ tên" value={values.fullName} autoComplete="off" disabled={busy} error={errors.fullName} onChange={value => change('fullName', value)} />
      <AccountField id="edit-account-email" name="email" type="email" label="Email" value={account.email} autoComplete="off" readOnly required={false} />
      <AccountField id="edit-account-phone" name="phone" label="Số điện thoại (không bắt buộc)" type="tel" value={values.phone} autoComplete="off" disabled={busy} required={false} error={errors.phone} onChange={value => change('phone', value)} />
      <Selector
        ref={roleRef}
        label="Vai trò"
        htmlName="role"
        value={values.role}
        options={roleOptions}
        isDisabled={busy}
        isReadOnly={actorId === account.id}
        status={errors.role ? { type: 'error', message: errors.role } : undefined}
        statusVariant="detached"
        controlClassName="admin-edit-role-control"
        width="100%"
        onChange={value => {
          if (value !== null) change('role', value as AccountRole);
        }}
      />
      {serverError && <Text as="p" className="account-form-error" role="alert">{serverError}</Text>}
      <div className="admin-dialog-actions">
        <button className="admin-secondary-button" type="button" disabled={busy} onClick={onCancel}>Hủy</button>
        <Button className="spa-button" label={busy ? 'Đang lưu thay đổi…' : 'Lưu thay đổi'} isDisabled={busy} variant="primary" type="submit" />
      </div>
    </form>
  );
}
