import { useState } from 'react';
import type { FormEvent } from 'react';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AdminSelectField } from './AdminSelectField';
import { accountRoles, formatAccountCode, roleLabels, validateAccessChange } from './accounts';
import type { AccessValues, AccountRole, AdminAccount } from './accounts';

type EditAccessFormProps = { accounts: AdminAccount[]; actorId: number; account: AdminAccount; onSave: (values: AccessValues) => void; onCancel: () => void };

export function EditAccessForm({ accounts, actorId, account, onSave, onCancel }: EditAccessFormProps) {
  const [values, setValues] = useState<AccessValues>({ role: account.role, active: account.active });
  const [error, setError] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const failure = validateAccessChange(accounts, actorId, account.id, values);
    if (failure) { setError(failure); return; }
    onSave(values);
  }

  return (
    <form className="admin-form" aria-label="Chỉnh sửa quyền và trạng thái" onSubmit={submit} noValidate>
      <dl className="admin-account-summary">
        <div><dt>Mã</dt><dd>{formatAccountCode(account.id)}</dd></div>
        <div><dt>Tên</dt><dd>{account.fullName}</dd></div>
        <div><dt>Email</dt><dd>{account.email}</dd></div>
      </dl>
      <AdminSelectField id="edit-account-role" name="role" label="Vai trò" value={values.role} options={accountRoles.map(role => ({ value: role, label: roleLabels[role] }))} onChange={value => { setValues(previous => ({ ...previous, role: value as AccountRole })); setError(''); }} />
      <AdminSelectField id="edit-account-status" name="status" label="Trạng thái" value={values.active ? 'active' : 'locked'} options={[{ value: 'active', label: 'Hoạt động' }, { value: 'locked', label: 'Đã khóa' }]} onChange={value => { setValues(previous => ({ ...previous, active: value === 'active' })); setError(''); }} />
      <Text as="p" className="admin-form-hint">Khóa tài khoản không xóa dữ liệu; tài khoản bị khóa sẽ không đăng nhập được.</Text>
      {error && <Text as="p" className="account-form-error" role="alert">{error}</Text>}
      <div className="admin-dialog-actions">
        <button className="admin-secondary-button" type="button" onClick={onCancel}>Hủy</button>
        <Button className="spa-button" label="Lưu thay đổi" variant="primary" type="submit" />
      </div>
    </form>
  );
}
