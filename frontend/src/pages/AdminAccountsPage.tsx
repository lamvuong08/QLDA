import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Icon } from '@astryxdesign/core/Icon';
import { Stack } from '@astryxdesign/core/Stack';
import { Lock, LockOpen, Pencil, Plus, Search } from 'lucide-react';
import { AdminLayout } from '../layouts/AdminLayout';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { WorkspaceDialog as AdminDialog } from '../components/WorkspaceDialog';
import { CreateAccountForm } from '../features/admin/CreateAccountForm';
import { accountRoles, createAccountSubmission, formatAccountCode, roleLabels, selfAccessError, statusLabel } from '../features/admin/accounts';
import type { AdminAccount, EditAccountValues, NewAccountValues, RoleFilter, StatusFilter } from '../features/admin/accounts';
import { accountChanges, accountErrorMessage, adminAccountsApi } from '../features/admin/accounts.api';
import type { AccountPage } from '../features/admin/accounts.api';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/apiClient';

type AccountDialog = { kind: 'create' } | { kind: 'edit' | 'status'; accountId: number };
type LoadState<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string };
const roleBadge = { CUSTOMER: 'neutral', STAFF: 'blue', ADMIN: 'teal' } as const;
const EditAccessForm = lazy(() => import('../features/admin/EditAccessForm'));

function AccountLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Stack gap={2} align="center">
      <Text as="p" role="alert">{message}</Text>
      <Button className="admin-secondary-button" label="Thử lại" onClick={onRetry} />
    </Stack>
  );
}

export function AdminAccountsPage() {
  const notice = useFeatureNotice();
  const { user, unauthorized, restore } = useAuth();
  const searchRef = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);
  const [submission] = useState(createAccountSubmission);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const [listAttempt, setListAttempt] = useState(0);
  const [detailAttempt, setDetailAttempt] = useState(0);
  const [list, setList] = useState<LoadState<AccountPage>>({ status: 'loading' });
  const [detail, setDetail] = useState<LoadState<AdminAccount>>({ status: 'loading' });
  const [dialog, setDialog] = useState<AccountDialog | null>(null);
  const [feedback, setFeedback] = useState('');
  const [writeError, setWriteError] = useState('');
  const [busy, setBusy] = useState(false);
  const actorId = user?.user_id;
  const accountId = dialog && 'accountId' in dialog ? dialog.accountId : undefined;
  const selected = detail.status === 'ready' && detail.data.id === accountId ? detail.data : undefined;
  const statusAction = selected?.active ? 'Khóa tài khoản' : 'Mở khóa tài khoản';
  const filtered = Boolean(search.trim()) || role !== 'all' || statusFilter !== 'all';
  const result = query === search && list.status === 'ready' ? list.data : undefined;
  const statusBlocked = selected && actorId !== undefined ? selfAccessError(actorId, selected.id, { active: !selected.active }) : undefined;

  const reportError = useCallback((cause: unknown) => {
    if (cause instanceof ApiError && cause.status === 401) unauthorized();
    if (cause instanceof ApiError && cause.status === 403 && !cause.code.startsWith('CSRF_')) {
      void restore({ background: true });
    }
    return accountErrorMessage(cause);
  }, [restore, unauthorized]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (query === search) return;
    const timer = window.setTimeout(() => setSearch(query), 350);
    return () => window.clearTimeout(timer);
  }, [query, search]);

  useEffect(() => {
    if (query !== search) return;
    let active = true;
    setList({ status: 'loading' });
    adminAccountsApi.list({ search, role, status: statusFilter, page }).then(data => {
      if (!active) return;
      const lastPage = Math.max(1, data.pagination.total_pages);
      if (page > lastPage) setPage(lastPage);
      else setList({ status: 'ready', data });
    }).catch(cause => {
      if (active) setList({ status: 'error', message: reportError(cause) });
    });
    return () => { active = false; };
  }, [query, search, role, statusFilter, page, listAttempt, reportError]);

  useEffect(() => {
    if (accountId === undefined) return;
    let active = true;
    setDetail({ status: 'loading' });
    adminAccountsApi.detail(accountId).then(data => {
      if (active) setDetail({ status: 'ready', data });
    }).catch(cause => {
      if (active) setDetail({ status: 'error', message: reportError(cause) });
    });
    return () => { active = false; };
  }, [accountId, detailAttempt, reportError]);

  function refreshList() {
    setList({ status: 'loading' });
    setListAttempt(attempt => attempt + 1);
  }

  function changeFilter<Value>(setValue: (value: Value) => void, value: Value) {
    setList({ status: 'loading' });
    setPage(1);
    setValue(value);
  }

  function goToPage(nextPage: number) {
    setList({ status: 'loading' });
    setPage(nextPage);
  }

  function openDialog(next: AccountDialog) {
    setFeedback('');
    setWriteError('');
    setDetail({ status: 'loading' });
    setDialog(next);
  }

  function closeDialog() {
    if (!submission.isPending()) setDialog(null);
  }

  async function submit(write: () => Promise<AdminAccount>, successMessage: (account: AdminAccount) => string) {
    if (submission.isPending()) return;
    setBusy(true);
    setWriteError('');
    await submission.run(write, account => {
      if (!mounted.current) return;
      setDialog(null);
      setFeedback(successMessage(account));
      refreshList();
    }, cause => {
      if (!mounted.current) return;
      const message = reportError(cause);
      if (cause instanceof ApiError && cause.status === 404 && accountId !== undefined) {
        setDetail({ status: 'error', message });
        refreshList();
      } else {
        setWriteError(message);
      }
    });
    if (mounted.current) setBusy(false);
  }

  function create(values: NewAccountValues) {
    void submit(() => adminAccountsApi.create(values), account => `Đã tạo tài khoản ${account.fullName}.`);
  }

  function saveEdit(values: EditAccountValues) {
    if (!selected || actorId === undefined) return;
    const changes = accountChanges(selected, values);
    const error = selfAccessError(actorId, selected.id, changes);
    if (error || !Object.keys(changes).length) {
      setWriteError(error ?? 'Chưa có thay đổi nào để lưu.');
      return;
    }
    void submit(() => adminAccountsApi.update(selected.id, changes), account => `Đã cập nhật tài khoản ${account.fullName}.`);
  }

  function changeStatus() {
    if (!selected || actorId === undefined || statusBlocked) return;
    void submit(
      () => adminAccountsApi.update(selected.id, { trang_thai: selected.active ? 0 : 1 }),
      account => `${account.active ? 'Đã mở khóa' : 'Đã khóa'} tài khoản ${account.fullName}.`,
    );
  }

  const detailPlaceholder = detail.status === 'error'
    ? <AccountLoadError message={detail.message} onRetry={() => setDetailAttempt(attempt => attempt + 1)} />
    : <Text as="p" role="status">Đang tải thông tin tài khoản…</Text>;

  return (
    <>
      <AdminLayout activeItem="accounts" title="Tài khoản và phân quyền" onUnavailable={notice.showUpcoming}>
        <div className="admin-toolbar">
          <label className="admin-search">
            <span className="admin-sr-only">Tìm theo tên hoặc email</span>
            <Search size={18} aria-hidden="true" />
            <input ref={searchRef} type="search" value={query} placeholder="Tìm theo tên hoặc email" autoComplete="off" maxLength={100} onChange={event => changeFilter(setQuery, event.target.value)} />
          </label>
          <label className="admin-toolbar-filter">
            <span className="admin-sr-only">Lọc theo vai trò</span>
            <select value={role} aria-label="Lọc theo vai trò" onChange={event => changeFilter(setRole, event.target.value as RoleFilter)}>
              <option value="all">Tất cả vai trò</option>
              {accountRoles.map(item => <option key={item} value={item}>{roleLabels[item]}</option>)}
            </select>
          </label>
          <label className="admin-toolbar-filter">
            <span className="admin-sr-only">Lọc theo trạng thái</span>
            <select value={statusFilter} aria-label="Lọc theo trạng thái" onChange={event => changeFilter(setStatusFilter, event.target.value as StatusFilter)}>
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
            {result && <Text as="p" className="admin-result-count" role="status">{result.pagination.total} tài khoản</Text>}
          </header>
          {query !== search || list.status === 'loading' ? (
            <Text as="p" className="admin-empty" role="status">Đang tải danh sách tài khoản…</Text>
          ) : list.status === 'error' ? (
            <div className="admin-empty"><AccountLoadError message={list.message} onRetry={refreshList} /></div>
          ) : result && result.accounts.length > 0 ? (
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
                {result.accounts.map(account => (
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
              {filtered ? 'Không tìm thấy tài khoản phù hợp. Hãy thử từ khóa hoặc bộ lọc khác.' : 'Chưa có tài khoản nào.'}
            </Text>
          )}
          {result && result.pagination.total_pages > 0 && (
            <nav className="admin-account-pagination" aria-label="Phân trang tài khoản">
              <Button className="admin-secondary-button" label="Trang trước" isDisabled={page <= 1} onClick={() => goToPage(page - 1)} />
              <Text role="status">Trang {result.pagination.page} / {result.pagination.total_pages}</Text>
              <Button className="admin-secondary-button" label="Trang sau" isDisabled={page >= result.pagination.total_pages} onClick={() => goToPage(page + 1)} />
            </nav>
          )}
        </section>
      </AdminLayout>

      <AdminDialog id="create-account" open={dialog?.kind === 'create'} title="Tạo tài khoản" fallbackFocus={searchRef} onClose={closeDialog}>
        <CreateAccountForm busy={busy} serverError={writeError} onCreate={create} onCancel={closeDialog} />
      </AdminDialog>
      <AdminDialog id="edit-access" open={dialog?.kind === 'edit'} title="Chỉnh sửa tài khoản" showCloseButton fallbackFocus={searchRef} onClose={closeDialog}>
        {selected && actorId !== undefined ? (
          <Suspense fallback={<Text as="p" role="status">Đang tải biểu mẫu…</Text>}>
            <EditAccessForm account={selected} actorId={actorId} busy={busy} serverError={writeError} onSave={saveEdit} onCancel={closeDialog} />
          </Suspense>
        ) : detailPlaceholder}
      </AdminDialog>
      <AdminDialog id="account-status" open={dialog?.kind === 'status'} title={selected ? statusAction : 'Trạng thái tài khoản'} showCloseButton={!selected} descriptionId={selected ? 'account-status-description' : undefined} fallbackFocus={searchRef} onClose={closeDialog}>
        {selected ? (
          <div className="admin-form">
            <Text as="p" id="account-status-description" className="admin-form-hint">
              {selected.active ? 'Bạn có muốn khóa tài khoản này?' : 'Bạn có muốn chuyển tài khoản này về trạng thái hoạt động?'}
            </Text>
            <dl className="admin-account-summary">
              <div><dt>Mã</dt><dd>{formatAccountCode(selected.id)}</dd></div>
              <div><dt>Họ tên</dt><dd>{selected.fullName}</dd></div>
              <div><dt>Email</dt><dd>{selected.email}</dd></div>
            </dl>
            {(statusBlocked || writeError) && <Text as="p" className="account-form-error" role="alert">{statusBlocked ?? writeError}</Text>}
            <div className="admin-dialog-actions">
              <button className="admin-secondary-button" type="button" disabled={busy} onClick={closeDialog}>Hủy</button>
              <Button className="spa-button" label={busy ? 'Đang cập nhật…' : statusAction} isDisabled={busy || Boolean(statusBlocked)} variant={selected.active ? 'destructive' : 'primary'} onClick={changeStatus} />
            </div>
          </div>
        ) : detailPlaceholder}
      </AdminDialog>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
