import { lazy, Suspense, useRef, useState } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Icon } from '@astryxdesign/core/Icon';
import { Lock, LockOpen, Pencil, Plus, Search } from 'lucide-react';
import { AdminLayout } from '../layouts/AdminLayout';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { WorkspaceDialog as AdminDialog } from '../components/WorkspaceDialog';
import { CreateAccountForm } from '../features/admin/CreateAccountForm';
import { accountRoles, createAccount, filterAccounts, formatAccountCode, roleLabels, statusLabel, updateAccess, updateAccount, validateAccessChange } from '../features/admin/accounts';
import type { EditAccountValues, NewAccountValues, RoleFilter, StatusFilter } from '../features/admin/accounts';
import { demoAccounts, demoAdminId } from '../features/admin/data';

type AccountDialog = { kind: 'create' } | { kind: 'edit' | 'status'; accountId: number };
const roleBadge = { CUSTOMER: 'neutral', STAFF: 'blue', ADMIN: 'teal' } as const;
const EditAccessForm = lazy(() => import('../features/admin/EditAccessForm'));

export function AdminAccountsPage() {
  const notice = useFeatureNotice();
  const searchRef = useRef<HTMLInputElement>(null);
  const [accounts, setAccounts] = useState(demoAccounts);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dialog, setDialog] = useState<AccountDialog | null>(null);
  const [feedback, setFeedback] = useState('');
  const [statusError, setStatusError] = useState('');
  const results = filterAccounts(accounts, query, role, statusFilter);
  const selected = accounts.find(account => dialog && 'accountId' in dialog && account.id === dialog.accountId);
  const statusAction = selected?.active ? 'Khóa tài khoản' : 'Mở khóa tài khoản';

  function openDialog(next: AccountDialog) {
    setFeedback('');
    setStatusError('');
    setDialog(next);
  }

  function closeDialog() {
    setDialog(null);
  }

  function create(values: NewAccountValues) {
    const result = createAccount(accounts, values);
    setAccounts(result.accounts);
    setFeedback(`Đã tạo tài khoản ${result.account.fullName}.`);
    closeDialog();
  }

  function saveEdit(values: EditAccountValues) {
    if (!selected) return;
    setAccounts(updateAccount(accounts, selected.id, values));
    setFeedback(`Đã cập nhật tài khoản ${values.fullName.trim()}.`);
    closeDialog();
  }

  function changeStatus() {
    if (!selected) return;
    const values = { role: selected.role, active: !selected.active };
    const error = validateAccessChange(accounts, demoAdminId, selected.id, values);
    if (error) {
      setStatusError(error);
      return;
    }
    setAccounts(updateAccess(accounts, selected.id, values));
    setFeedback(`${values.active ? 'Đã mở khóa' : 'Đã khóa'} tài khoản ${selected.fullName}.`);
    closeDialog();
  }

  return (
    <>
      <AdminLayout activeItem="accounts" title="Tài khoản và phân quyền" onUnavailable={notice.showUpcoming}>
        <Text as="p" className="admin-demo-note">Dữ liệu minh họa. Thay đổi sẽ mất khi tải lại trang.</Text>
        <div className="admin-toolbar">
          <label className="admin-search">
            <span className="admin-sr-only">Tìm theo tên hoặc email</span>
            <Search size={18} aria-hidden="true" />
            <input ref={searchRef} type="search" value={query} placeholder="Tìm theo tên hoặc email" autoComplete="off" onChange={event => setQuery(event.target.value)} />
          </label>
          <label className="admin-toolbar-filter">
            <span className="admin-sr-only">Lọc theo vai trò</span>
            <select value={role} onChange={event => setRole(event.target.value as RoleFilter)}>
              <option value="all">Tất cả vai trò</option>
              {accountRoles.map(item => <option key={item} value={item}>{roleLabels[item]}</option>)}
            </select>
          </label>
          <label className="admin-toolbar-filter">
            <span className="admin-sr-only">Lọc theo trạng thái</span>
            <select value={statusFilter} onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Hoạt động</option>
              <option value="locked">Đã khóa</option>
            </select>
          </label>
          <Button className="spa-button admin-create-button" label="Tạo tài khoản" icon={<Icon icon={Plus} size="sm" />} variant="primary" onClick={() => openDialog({ kind: 'create' })} />
        </div>

        <Text as="p" className={feedback ? 'admin-feedback' : 'admin-sr-only'} role="status">{feedback}</Text>

        <section className="admin-card" aria-labelledby="accounts-heading">
          <header className="admin-card-header">
            <Heading level={2} id="accounts-heading" className="admin-card-title">Tài khoản</Heading>
            <Text as="p" className="admin-result-count" role="status">{results.length} tài khoản</Text>
          </header>
          {results.length > 0 ? (
            <table className="admin-table" role="table" aria-labelledby="accounts-heading">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">Mã</th>
                  <th role="columnheader" scope="col">Họ tên</th>
                  <th role="columnheader" scope="col">Email</th>
                  <th role="columnheader" scope="col">Vai trò</th>
                  <th role="columnheader" scope="col">Trạng thái</th>
                  <th role="columnheader" scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {results.map(account => (
                  <tr key={account.id} role="row">
                    <td role="cell" data-label="Mã"><strong>{formatAccountCode(account.id)}</strong></td>
                    <td role="cell" data-label="Họ tên"><span>{account.fullName}</span></td>
                    <td role="cell" data-label="Email"><span>{account.email}</span></td>
                    <td role="cell" data-label="Vai trò"><Badge variant={roleBadge[account.role]} label={roleLabels[account.role]} /></td>
                    <td role="cell" data-label="Trạng thái"><Badge variant={account.active ? 'success' : 'error'} label={statusLabel(account.active)} /></td>
                    <td role="cell" data-label="Thao tác">
                      <div className="admin-row-actions">
                        <Button label={`Chỉnh sửa ${account.fullName}`} tooltip="Chỉnh sửa" icon={<Icon icon={Pencil} size="sm" />} isIconOnly variant="ghost" onClick={() => openDialog({ kind: 'edit', accountId: account.id })} />
                        <Button label={`${account.active ? 'Khóa' : 'Mở khóa'} ${account.fullName}`} tooltip={account.active ? 'Khóa' : 'Mở khóa'} icon={<Icon icon={account.active ? Lock : LockOpen} size="sm" />} isIconOnly variant="ghost" onClick={() => openDialog({ kind: 'status', accountId: account.id })} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Text as="p" className="admin-empty">
              {accounts.length === 0 ? 'Chưa có tài khoản nào.' : 'Không tìm thấy tài khoản phù hợp. Hãy thử từ khóa hoặc bộ lọc khác.'}
            </Text>
          )}
        </section>
      </AdminLayout>

      <AdminDialog id="create-account" open={dialog?.kind === 'create'} title="Tạo tài khoản" fallbackFocus={searchRef} onClose={closeDialog}>
        <CreateAccountForm accounts={accounts} onCreate={create} onCancel={closeDialog} />
      </AdminDialog>
      <AdminDialog id="edit-access" open={dialog?.kind === 'edit'} title="Chỉnh sửa tài khoản" showCloseButton fallbackFocus={searchRef} onClose={closeDialog}>
        {selected && (
          <Suspense fallback={<Text as="p" role="status">Đang tải biểu mẫu…</Text>}>
            <EditAccessForm account={selected} accounts={accounts} actorId={demoAdminId} onSave={saveEdit} onCancel={closeDialog} />
          </Suspense>
        )}
      </AdminDialog>
      <AdminDialog id="account-status" open={dialog?.kind === 'status'} title={statusAction} descriptionId="account-status-description" fallbackFocus={searchRef} onClose={closeDialog}>
        {selected && (
          <div className="admin-form">
            <Text as="p" id="account-status-description" className="admin-form-hint">
              {selected.active ? 'Bạn có muốn khóa tài khoản này?' : 'Bạn có muốn chuyển tài khoản này về trạng thái hoạt động?'}
            </Text>
            <dl className="admin-account-summary">
              <div><dt>Mã</dt><dd>{formatAccountCode(selected.id)}</dd></div>
              <div><dt>Họ tên</dt><dd>{selected.fullName}</dd></div>
              <div><dt>Email</dt><dd>{selected.email}</dd></div>
            </dl>
            {statusError && <Text as="p" className="account-form-error" role="alert">{statusError}</Text>}
            <div className="admin-dialog-actions">
              <button className="admin-secondary-button" type="button" onClick={closeDialog}>Hủy</button>
              <Button className="spa-button" label={statusAction} variant={selected.active ? 'destructive' : 'primary'} onClick={changeStatus} />
            </div>
          </div>
        )}
      </AdminDialog>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
