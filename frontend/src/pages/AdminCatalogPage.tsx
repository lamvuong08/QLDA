import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Eye, EyeOff, Pencil, Search } from 'lucide-react';
import { FeatureNotice } from '../components/FeatureNotice';
import { useAuth } from '../context/AuthContext';
import { CatalogForm } from '../features/admin-catalog/CatalogForm';
import { adminCatalogApi, catalogErrorMessage } from '../features/admin-catalog/catalog.api';
import type { CatalogPage } from '../features/admin-catalog/catalog.api';
import { catalogCode, formatCatalogPrice, optionLabel } from '../features/admin-catalog/catalog';
import type { CatalogEntry, CatalogEntryDetails, CatalogOption } from '../features/admin-catalog/catalog';
import type { CatalogSection } from '../features/admin-catalog/routes';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AdminLayout } from '../layouts/AdminLayout';
import { ApiError } from '../services/apiClient';
import '../styles/admin-catalog.css';

type CatalogView = { kind: 'list' | 'create' }
  | { kind: 'edit'; id: number; draft?: CatalogEntryDetails }
  | { kind: 'visibility'; entry: CatalogEntry; draft?: CatalogEntryDetails };
type LoadState<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string };

const copy = {
  services: {
    noun: 'dịch vụ', listTitle: 'Quản lý dịch vụ', listSubtitle: 'Thêm, sửa, ẩn dịch vụ khỏi danh mục khách hàng.',
    formTitle: 'Thêm / sửa dịch vụ', formSubtitle: 'Thông tin hiển thị trên website khách hàng.',
    create: 'Thêm dịch vụ', catalog: 'Danh mục', code: 'Mã dịch vụ', name: 'Tên dịch vụ', quantity: 'Thời lượng', price: 'Giá',
  },
  packages: {
    noun: 'gói liệu trình', listTitle: 'Quản lý gói liệu trình', listSubtitle: 'Thêm, sửa, ẩn gói nhiều buổi.',
    formTitle: 'Thêm / sửa gói', formSubtitle: 'Thiết lập dịch vụ, số buổi và chính sách.',
    create: 'Thêm gói', catalog: 'Danh mục gói', code: 'Mã gói', name: 'Tên gói', quantity: 'Số buổi', price: 'Giá gói',
  },
} as const;

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Stack className="admin-catalog-load-error" gap={2} align="start">
      <Text as="p" className="admin-catalog-error" role="alert">{message}</Text>
      <Button className="admin-secondary-button" label="Thử lại" onClick={onRetry} />
    </Stack>
  );
}

export default function AdminCatalogPage({ section }: { section: CatalogSection }) {
  const notice = useFeatureNotice();
  const { unauthorized, restore } = useAuth();
  const [view, setView] = useState<CatalogView>({ kind: 'list' });
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [parent, setParent] = useState('');
  const [page, setPage] = useState(1);
  const [results, setResults] = useState<LoadState<CatalogPage>>({ status: 'loading' });
  const [options, setOptions] = useState<LoadState<CatalogOption[]>>({ status: 'loading' });
  const [detail, setDetail] = useState<LoadState<CatalogEntry>>({ status: 'loading' });
  const [listAttempt, setListAttempt] = useState(0);
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const [detailAttempt, setDetailAttempt] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const mounted = useRef(false);
  const focusMain = useRef(false);
  const labels = copy[section];
  const list = view.kind === 'list';
  const editId = view.kind === 'edit' ? view.id : view.kind === 'visibility' && view.draft ? view.entry.id : undefined;
  const selected = view.kind === 'visibility' ? view.entry : detail.status === 'ready' ? detail.data : undefined;
  const visibilityAction = selected?.visible ? 'Ẩn' : 'Hiện';
  const title = list ? labels.listTitle : view.kind === 'visibility' ? 'Ẩn / hiện dịch vụ hoặc gói' : labels.formTitle;
  const subtitle = list ? labels.listSubtitle : view.kind === 'visibility' ? 'Cập nhật trạng thái hiển thị trong danh mục.' : labels.formSubtitle;

  const reportError = useCallback((cause: unknown) => {
    if (cause instanceof ApiError && cause.status === 401) unauthorized();
    if (cause instanceof ApiError && cause.status === 403 && !cause.code.startsWith('CSRF_')) {
      void restore({ background: true });
    }
    return catalogErrorMessage(cause);
  }, [unauthorized, restore]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!list) return;
    let active = true;
    setResults({ status: 'loading' });
    const timer = window.setTimeout(() => {
      adminCatalogApi.list(section, {
        page, search: query, status: status === '' ? undefined : status === '1' ? 1 : 0,
        parentId: parent ? Number(parent) : undefined,
      }).then(data => {
        if (!active) return;
        const lastPage = Math.max(data.pagination.total_pages, 1);
        if (page > lastPage) setPage(lastPage);
        else setResults({ status: 'ready', data });
      }).catch(cause => {
        if (active) setResults({ status: 'error', message: reportError(cause) });
      });
    }, query ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [list, section, query, status, parent, page, listAttempt, reportError]);

  useEffect(() => {
    let active = true;
    setOptions({ status: 'loading' });
    adminCatalogApi.options(section).then(data => {
      if (active) setOptions({ status: 'ready', data });
    }).catch(cause => {
      if (active) setOptions({ status: 'error', message: reportError(cause) });
    });
    return () => { active = false; };
  }, [section, optionsAttempt, reportError]);

  useEffect(() => {
    if (editId === undefined) return;
    let active = true;
    setDetail({ status: 'loading' });
    adminCatalogApi.detail(section, editId).then(data => {
      if (active) setDetail({ status: 'ready', data });
    }).catch(cause => {
      if (active) setDetail({ status: 'error', message: reportError(cause) });
    });
    return () => { active = false; };
  }, [section, editId, detailAttempt, reportError]);

  useEffect(() => {
    function refresh(event: PageTransitionEvent) {
      if (event.persisted && list) {
        setListAttempt(attempt => attempt + 1);
        setOptionsAttempt(attempt => attempt + 1);
      }
    }
    window.addEventListener('pageshow', refresh);
    return () => window.removeEventListener('pageshow', refresh);
  }, [list]);

  useLayoutEffect(() => {
    if (!focusMain.current) return;
    focusMain.current = false;
    document.getElementById('main-content')?.focus();
  }, [view]);

  function show(next: CatalogView) {
    focusMain.current = true;
    if (next.kind === 'list') setResults({ status: 'loading' });
    setView(next);
    setFeedback('');
    setError('');
  }

  function changeFilter(setValue: (value: string) => void, value: string) {
    setResults({ status: 'loading' });
    setPage(1);
    setValue(value);
  }

  async function save(write: () => Promise<boolean | void>, message: string) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const changed = await write();
      if (!mounted.current) return;
      show({ kind: 'list' });
      if (changed !== false) setFeedback(message);
    } catch (cause) {
      if (mounted.current) setError(reportError(cause));
    } finally {
      saving.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function saveForm(details: CatalogEntryDetails) {
    if (view.kind === 'create') {
      void save(() => adminCatalogApi.create(details), `Đã thêm ${details.name}.`);
    } else if (view.kind === 'edit' && selected) {
      if (selected.visible !== details.visible) show({ kind: 'visibility', entry: selected, draft: details });
      else void save(() => adminCatalogApi.update(selected, details), `Đã lưu ${details.name}.`);
    }
  }

  const parentLabel = section === 'services' ? 'Loại dịch vụ' : 'Dịch vụ liên kết';
  const pagination = results.status === 'ready' ? results.data.pagination : undefined;
  const draft = view.kind === 'edit' ? view.draft ?? selected : undefined;

  return (
    <>
      <AdminLayout activeItem={section} title={title} workspaceLabel={view.kind === 'visibility' ? `Không gian vận hành / ${labels.catalog}` : 'Không gian vận hành'} onUnavailable={notice.showUpcoming}>
        <Text as="p" className="admin-catalog-subtitle">{subtitle}</Text>
        {list ? (
          <>
            <Stack className="admin-toolbar admin-catalog-toolbar" direction="horizontal" wrap="wrap">
              <label className="admin-search">
                <Text className="admin-sr-only">Tìm {labels.noun} theo tên hoặc mã</Text>
                <Search size={18} aria-hidden="true" />
                <input type="search" value={query} maxLength={100} placeholder={`Tìm ${labels.noun}`} autoComplete="off"
                  onChange={event => changeFilter(setQuery, event.target.value)} />
              </label>
              <label className="admin-toolbar-filter">
                <Text className="admin-sr-only">Trạng thái hiển thị</Text>
                <select className="admin-select" value={status} onChange={event => changeFilter(setStatus, event.target.value)}>
                  <option value="">Mọi trạng thái</option><option value="1">Đang hiển thị</option><option value="0">Đã ẩn</option>
                </select>
              </label>
              <label className="admin-toolbar-filter">
                <Text className="admin-sr-only">{parentLabel}</Text>
                <select className="admin-select" value={parent} disabled={options.status !== 'ready'}
                  onChange={event => changeFilter(setParent, event.target.value)}>
                  <option value="">{options.status === 'loading' ? `Đang tải ${parentLabel.toLocaleLowerCase('vi')}…` : `Mọi ${parentLabel.toLocaleLowerCase('vi')}`}</option>
                  {options.status === 'ready' && options.data.map(option => <option key={option.id} value={option.id}>{optionLabel(option)}</option>)}
                </select>
              </label>
              <Button className="admin-create-button" label={labels.create} variant="primary" onClick={() => show({ kind: 'create' })} />
            </Stack>
            {options.status === 'error' && <LoadError message={`Chưa tải được bộ lọc. ${options.message}`}
              onRetry={() => setOptionsAttempt(attempt => attempt + 1)} />}
            <Text as="p" className={feedback ? 'admin-feedback' : 'admin-sr-only'} role="status">{feedback}</Text>
            <section className="admin-card admin-catalog-list" aria-labelledby="admin-catalog-heading">
              <Heading level={2} id="admin-catalog-heading" className="admin-card-title">{labels.catalog}</Heading>
              {results.status === 'loading' && <Text as="p" className="admin-empty" role="status">Đang tải danh sách…</Text>}
              {results.status === 'error' && <LoadError message={results.message} onRetry={() => setListAttempt(attempt => attempt + 1)} />}
              {results.status === 'ready' && (results.data.entries.length ? (
                <table className="admin-table" role="table" aria-labelledby="admin-catalog-heading">
                  <thead role="rowgroup"><tr role="row">
                    {[labels.code, labels.name, labels.quantity, labels.price, 'Trạng thái hiển thị'].map(label => (
                      <th key={label} scope="col" role="columnheader">{label}</th>
                    ))}
                    <th scope="col" role="columnheader"><Text className="admin-sr-only">Thao tác</Text></th>
                  </tr></thead>
                  <tbody role="rowgroup">
                    {results.data.entries.map(entry => (
                      <tr key={entry.id} role="row">
                        <td data-label={labels.code} role="cell">{catalogCode(section, entry.id)}</td>
                        <td data-label={labels.name} role="cell">
                          <Stack>{entry.name}
                            {entry.section === 'packages' && <Text className="admin-catalog-linked-service">{optionLabel({ id: entry.serviceId, name: entry.serviceName, visible: entry.serviceVisible })}</Text>}
                          </Stack>
                        </td>
                        <td data-label={labels.quantity} role="cell">{entry.section === 'services' ? `${entry.minutes} phút` : `${entry.sessions} buổi`}</td>
                        <td data-label={labels.price} role="cell">{formatCatalogPrice(entry.price)}</td>
                        <td data-label="Trạng thái" role="cell"><Badge variant={entry.visible ? 'success' : 'neutral'} label={entry.visible ? 'Đang hiển thị' : 'Đã ẩn'} /></td>
                        <td data-label="Thao tác" role="cell">
                          <Stack className="admin-row-actions" direction="horizontal">
                            <Button label={`Chỉnh sửa ${entry.name}`} tooltip="Chỉnh sửa" icon={<Icon icon={Pencil} size="sm" />} isIconOnly variant="ghost"
                              onClick={() => { setDetail({ status: 'loading' }); show({ kind: 'edit', id: entry.id }); }} />
                            <Button label={`${entry.visible ? 'Ẩn' : 'Hiện'} ${entry.name}`} tooltip={entry.visible ? 'Ẩn' : 'Hiện'}
                              icon={<Icon icon={entry.visible ? EyeOff : Eye} size="sm" />} isIconOnly variant="ghost"
                              onClick={() => show({ kind: 'visibility', entry })} />
                          </Stack>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <Text as="p" className="admin-empty" role="status">
                {query.trim() || status || parent ? `Không tìm thấy ${labels.noun} phù hợp.` : `Chưa có ${labels.noun}.`}
              </Text>)}
              {pagination && pagination.total_pages > 1 && (
                <nav className="admin-catalog-pagination" aria-label="Phân trang danh mục">
                  <Button className="admin-secondary-button" label="Trang trước" isDisabled={page <= 1}
                    onClick={() => { setResults({ status: 'loading' }); setPage(page - 1); }} />
                  <Text role="status">Trang {pagination.page} / {pagination.total_pages} · {pagination.total} {labels.noun}</Text>
                  <Button className="admin-secondary-button" label="Trang sau" isDisabled={page >= pagination.total_pages}
                    onClick={() => { setResults({ status: 'loading' }); setPage(page + 1); }} />
                </nav>
              )}
            </section>
          </>
        ) : view.kind === 'visibility' ? (
          <section className="admin-card admin-catalog-confirm" aria-labelledby="catalog-confirm-heading">
            <Heading level={2} id="catalog-confirm-heading">{visibilityAction} {view.draft?.name ?? view.entry.name}?</Heading>
            <Text as="p" className="admin-feedback">
              {view.entry.visible ? 'Mục này sẽ được ẩn khỏi danh mục khách hàng.' : 'Mục này sẽ được bật hiển thị trong danh mục.'}
              {' '}Lịch hẹn và đơn hàng hiện có được giữ lại.
            </Text>
            {error && <Text as="p" className="admin-catalog-error" role="alert">{error}</Text>}
            <Stack className="admin-catalog-actions" direction="horizontal" wrap="wrap">
              <Button className="admin-create-button" label={`Xác nhận ${visibilityAction.toLocaleLowerCase('vi')}`} variant="primary" isLoading={busy}
                onClick={() => void save(
                  () => view.draft ? adminCatalogApi.update(view.entry, view.draft) : adminCatalogApi.setVisibility(view.entry, !view.entry.visible),
                  `Đã ${visibilityAction.toLocaleLowerCase('vi')} ${view.draft?.name ?? view.entry.name}.`,
                )} />
              <Button className="admin-secondary-button" label="Hủy" variant="ghost" isDisabled={busy}
                onClick={() => show(view.draft
                  ? { kind: 'edit', id: view.entry.id, draft: { ...view.draft, visible: view.entry.visible } }
                  : { kind: 'list' })} />
            </Stack>
          </section>
        ) : options.status !== 'ready' || (view.kind === 'edit' && detail.status !== 'ready') ? (
          <section className="admin-card admin-catalog-confirm" aria-label={labels.formTitle}>
            {options.status === 'error' && <LoadError message={`Chưa tải được lựa chọn. ${options.message}`}
              onRetry={() => setOptionsAttempt(attempt => attempt + 1)} />}
            {view.kind === 'edit' && detail.status === 'error' && <LoadError message={detail.message}
              onRetry={() => setDetailAttempt(attempt => attempt + 1)} />}
            {(options.status === 'loading' || (view.kind === 'edit' && detail.status === 'loading')) &&
              <Text as="p" role="status">Đang tải thông tin {labels.noun}…</Text>}
            <Button className="admin-secondary-button" label="Về danh sách" onClick={() => show({ kind: 'list' })} />
          </section>
        ) : (
          <CatalogForm key={view.kind === 'edit' ? view.id : 'new'} section={section} entry={draft} options={options.data}
            busy={busy} saveError={error} onSave={saveForm} onCancel={() => show({ kind: 'list' })} />
        )}
      </AdminLayout>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
