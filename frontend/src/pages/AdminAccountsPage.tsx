import { useState } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AdminLayout } from '../layouts/AdminLayout';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AdminDialog } from '../features/admin/AdminDialog';
import { CreateAccountForm } from '../features/admin/CreateAccountForm';
import { EditAccessForm } from '../features/admin/EditAccessForm';
import { accountRoles, createAccount, filterAccounts, formatAccountCode, roleLabels, statusLabel, updateAccess } from '../features/admin/accounts';
import type { AccessValues, NewAccountValues, RoleFilter } from '../features/admin/accounts';
import { demoAccounts, demoAdminId } from '../features/admin/data';

export function AdminAccountsPage() {
  const notice = useFeatureNotice();
  const [accounts, setAccounts] = useState(demoAccounts);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<RoleFilter>('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<'create' | 'edit' | null>(null);
  const [status, setStatus] = useState('');
  const results = filterAccounts(accounts, query, role);
  const selected = accounts.find(account => account.id === selectedId);

  function create(values: NewAccountValues) {
    const result = createAccount(accounts, values);
    setAccounts(result.accounts);
    setSelectedId(result.account.id);
    setDialog(null);
    setStatus(`Đã tạo tài khoản ${formatAccountCode(result.account.id)} (${roleLabels[result.account.role]}) trong bản minh họa.`);
  }

  function saveAccess(values: AccessValues) {
    if (!selected) return;
    setAccounts(updateAccess(accounts, selected.id, values));
    setDialog(null);
    setStatus(`Đã cập nhật ${formatAccountCode(selected.id)}: ${roleLabels[values.role]} · ${statusLabel(values.active)}.`);
  }

  function openEdit() {
    if (!selected) { setStatus('Vui lòng chọn một tài khoản trong bảng trước khi chỉnh sửa.'); return; }
    setDialog('edit');
  }

  return (
    <>
      <AdminLayout activeItem="accounts" title="Tài khoản và phân quyền" subtitle="Quản trị 3 vai trò, kiểm soát truy cập." onUnavailable={notice.showUpcoming}>
        <div className="admin-toolbar">
          <div className="account-field-shell admin-search">
            <label htmlFor="account-search">Tìm tài khoản</label>
            <input id="account-search" type="search" value={query} placeholder="Email / tên" autoComplete="off" onChange={event => setQuery(event.target.value)} />
          </div>
          <label className="admin-sr-only" htmlFor="account-role-filter">Lọc theo vai trò</label>
          <select id="account-role-filter" className="admin-filter" value={role} onChange={event => setRole(event.target.value as RoleFilter)}>
            <option value="all">Tất cả vai trò</option>
            {accountRoles.map(item => <option key={item} value={item}>{roleLabels[item]}</option>)}
          </select>
          <Button className="spa-button" label="+ Tạo tài khoản" variant="primary" onClick={() => { setStatus(''); setDialog('create'); }} />
        </div>

        <section className="admin-card" aria-labelledby="accounts-heading">
          <Heading level={2} id="accounts-heading" className="admin-card-title">Tài khoản</Heading>
          <Text as="p" className="admin-sr-only" role="status" aria-live="polite">Tìm thấy {results.length} tài khoản</Text>
          <table className="admin-table">
            <thead>
              <tr><th scope="col">Mã</th><th scope="col">Tên</th><th scope="col">Email</th><th scope="col">Vai trò</th><th scope="col">Trạng thái</th></tr>
            </thead>
            <tbody>
              {results.map(account => (
                <tr key={account.id} className={account.id === selectedId ? 'is-selected' : undefined} onClick={() => setSelectedId(account.id)}>
                  <td data-label="Mã">
                    <label className="admin-row-select">
                      <input type="radio" name="selected-account" checked={account.id === selectedId} onChange={() => setSelectedId(account.id)} aria-label={`Chọn ${formatAccountCode(account.id)} ${account.fullName}`} />
                      <strong>{formatAccountCode(account.id)}</strong>
                    </label>
                  </td>
                  <td data-label="Tên">{account.fullName}</td>
                  <td data-label="Email">{account.email}</td>
                  <td data-label="Vai trò">{roleLabels[account.role]}</td>
                  <td data-label="Trạng thái"><span className={`admin-status${account.active ? '' : ' is-locked'}`}>{statusLabel(account.active)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {results.length === 0 && <Text as="p" className="admin-empty">Không tìm thấy tài khoản phù hợp. Thử từ khóa hoặc vai trò khác.</Text>}
        </section>

        <div className="admin-actions">
          <Button className="spa-button" label="Chỉnh sửa quyền / trạng thái" variant="primary" onClick={openEdit} />
          {selected && <Text as="p" className="admin-selection">Đang chọn: {formatAccountCode(selected.id)} · {selected.fullName}</Text>}
        </div>
        {status && <Text as="p" className="admin-status-message" role="status">{status}</Text>}

        <aside className="admin-demo-note" aria-label="Chế độ minh họa">
          <Text as="p" className="admin-demo-title">Chế độ minh họa · Chưa kết nối API quản trị tài khoản.</Text>
          <Text as="p" className="admin-demo-copy">Dữ liệu là tài khoản mẫu, thay đổi chỉ giữ trong trang hiện tại và mất khi tải lại. Mật khẩu tạm chỉ được kiểm tra hợp lệ, không được lưu. Khi tích hợp, backend phải xác thực JWT và chỉ cho vai trò Quản trị truy cập.</Text>
        </aside>
      </AdminLayout>

      <AdminDialog id="create-account" open={dialog === 'create'} title="Tạo tài khoản" onClose={() => setDialog(null)}>
        <CreateAccountForm accounts={accounts} onCreate={create} onCancel={() => setDialog(null)} />
      </AdminDialog>
      <AdminDialog id="edit-access" open={dialog === 'edit'} title="Chỉnh sửa quyền / trạng thái" onClose={() => setDialog(null)}>
        {selected && <EditAccessForm accounts={accounts} actorId={demoAdminId} account={selected} onSave={saveAccess} onCancel={() => setDialog(null)} />}
      </AdminDialog>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
