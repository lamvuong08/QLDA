import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { Eye, EyeOff, Pencil, Search } from 'lucide-react';
import { FeatureNotice } from '../components/FeatureNotice';
import { CatalogForm } from '../features/admin-catalog/CatalogForm';
import { filterCatalog, saveCatalogEntry, setCatalogVisibility } from '../features/admin-catalog/catalog';
import type { CatalogEntry, CatalogEntryDetails } from '../features/admin-catalog/catalog';
import { readCatalog, writeCatalog } from '../features/admin-catalog/mockCatalog';
import type { CatalogSection } from '../features/admin-catalog/routes';
import { formatPrice } from '../features/catalog/format';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AdminLayout } from '../layouts/AdminLayout';
import '../styles/admin-catalog.css';

type CatalogView = { kind: 'list' | 'create' }
  | { kind: 'edit' | 'visibility'; id: string; draft?: CatalogEntryDetails };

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

function loadCatalog(adminId: number) {
  try {
    return readCatalog(adminId);
  } catch {
    return null;
  }
}

export default function AdminCatalogPage({ section, adminId }: { section: CatalogSection; adminId: number }) {
  const notice = useFeatureNotice();
  const [entries, setEntries] = useState(() => loadCatalog(adminId));
  const [view, setView] = useState<CatalogView>({ kind: 'list' });
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const focusMain = useRef(false);
  const labels = copy[section];
  const selected = 'id' in view ? entries?.find(entry => entry.section === section && entry.id === view.id) : undefined;
  const draft = 'draft' in view ? view.draft : undefined;
  const list = view.kind === 'list';
  const changingVisibility = view.kind === 'visibility';
  const visibilityAction = selected?.visible ? 'Ẩn' : 'Hiện';
  const title = list ? labels.listTitle : changingVisibility ? 'Ẩn / hiện dịch vụ hoặc gói' : labels.formTitle;
  const subtitle = list ? labels.listSubtitle : changingVisibility ? 'Không xóa dữ liệu nghiệp vụ.' : labels.formSubtitle;
  const results = entries ? filterCatalog(entries, section, query) : [];

  useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (event.persisted) setEntries(loadCatalog(adminId));
    }
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, [adminId]);

  useLayoutEffect(() => {
    if (!focusMain.current) return;
    focusMain.current = false;
    document.getElementById('main-content')?.focus();
  }, [view]);

  function show(next: CatalogView) {
    focusMain.current = true;
    setView(next);
    setFeedback('');
    setError('');
  }

  function update(next: CatalogEntry[], message: string) {
    try {
      writeCatalog(adminId, next);
      setEntries(next);
      show({ kind: 'list' });
      setFeedback(message);
    } catch {
      setError('Chưa lưu được dữ liệu minh họa. Vui lòng kiểm tra quyền lưu dữ liệu của trình duyệt và thử lại.');
    }
  }

  return (
    <>
      <AdminLayout activeItem={section} title={title} workspaceLabel={changingVisibility ? `Không gian vận hành / ${labels.catalog}` : 'Không gian vận hành'} onUnavailable={notice.showUpcoming}>
        <Text as="p" className="admin-catalog-subtitle">{subtitle}</Text>
        {error && <Text as="p" className="admin-catalog-error" role="alert">{error}</Text>}
        {!entries ? (
          <section className="admin-card admin-catalog-confirm">
            <Text as="p" role="alert">Chưa đọc được dữ liệu minh họa của danh mục.</Text>
            <Button className="admin-secondary-button" label="Thử lại" onClick={() => setEntries(loadCatalog(adminId))} />
          </section>
        ) : list ? (
          <>
            <div className="admin-toolbar admin-catalog-toolbar">
              <label className="admin-search">
                <span className="admin-sr-only">Tìm {labels.noun} theo tên hoặc mã</span>
                <Search size={18} aria-hidden="true" />
                <input type="search" value={query} placeholder={`Tìm ${labels.noun}`} autoComplete="off" onChange={event => setQuery(event.target.value)} />
              </label>
              <Button className="admin-create-button" label={labels.create} variant="primary" onClick={() => show({ kind: 'create' })} />
            </div>
            <Text as="p" className={feedback ? 'admin-feedback' : 'admin-sr-only'} role="status">{feedback}</Text>
            <section className="admin-card admin-catalog-list" aria-labelledby="admin-catalog-heading">
              <Heading level={2} id="admin-catalog-heading" className="admin-card-title">{labels.catalog}</Heading>
              {results.length ? (
                <table className="admin-table" role="table" aria-labelledby="admin-catalog-heading">
                  <thead role="rowgroup"><tr role="row">
                    {[labels.code, labels.name, labels.quantity, labels.price, 'Trạng thái hiển thị'].map(label => (
                      <th key={label} scope="col" role="columnheader">{label}</th>
                    ))}
                    <th scope="col" role="columnheader"><span className="admin-sr-only">Thao tác</span></th>
                  </tr></thead>
                  <tbody role="rowgroup">
                    {results.map(entry => (
                      <tr key={entry.id} role="row">
                        <td data-label={labels.code} role="cell">{entry.id}</td>
                        <td data-label={labels.name} role="cell">{entry.name}</td>
                        <td data-label={labels.quantity} role="cell">{entry.section === 'services' ? `${entry.minutes} phút` : `${entry.sessions} buổi`}</td>
                        <td data-label={labels.price} role="cell">{formatPrice(entry.price)}</td>
                        <td data-label="Trạng thái" role="cell"><Badge variant={entry.visible ? 'success' : 'neutral'} label={entry.visible ? 'Đang hiển thị' : 'Đã ẩn'} /></td>
                        <td data-label="Thao tác" role="cell">
                          <div className="admin-row-actions">
                            <Button label={`Chỉnh sửa ${entry.name}`} tooltip="Chỉnh sửa" icon={<Icon icon={Pencil} size="sm" />} isIconOnly variant="ghost" onClick={() => show({ kind: 'edit', id: entry.id })} />
                            <Button label={`${entry.visible ? 'Ẩn' : 'Hiện'} ${entry.name}`} tooltip={entry.visible ? 'Ẩn' : 'Hiện'} icon={<Icon icon={entry.visible ? EyeOff : Eye} size="sm" />} isIconOnly variant="ghost" onClick={() => show({ kind: 'visibility', id: entry.id })} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <Text as="p" className="admin-empty" role="status">Không tìm thấy {labels.noun} phù hợp.</Text>}
            </section>
            <Text as="p" className="admin-demo-note">Dữ liệu minh họa. Thay đổi chỉ lưu trong tab hiện tại.</Text>
          </>
        ) : view.kind !== 'create' && !selected ? (
          <section className="admin-card admin-catalog-confirm">
            <Text as="p" role="status">Không tìm thấy {labels.noun} đã chọn.</Text>
            <Button className="admin-secondary-button" label="Về danh sách" onClick={() => show({ kind: 'list' })} />
          </section>
        ) : changingVisibility && selected ? (
          <section className="admin-card admin-catalog-confirm" aria-labelledby="catalog-confirm-heading">
            <Heading level={2} id="catalog-confirm-heading">{visibilityAction} {draft?.name ?? selected.name} {selected.visible ? 'khỏi' : 'trong'} danh mục?</Heading>
            <Text as="p" className="admin-feedback">
              {selected.visible ? 'Mục này sẽ được ẩn khỏi danh mục minh họa.' : 'Mục này sẽ hiển thị lại trong danh mục minh họa.'} Lịch hẹn và đơn hàng hiện có được giữ lại.
            </Text>
            <div className="admin-catalog-actions">
              <Button className="admin-create-button" label={`Xác nhận ${visibilityAction.toLocaleLowerCase('vi')}`} variant="primary"
                onClick={() => update(
                  draft ? saveCatalogEntry(entries, draft, selected.id) : setCatalogVisibility(entries, selected.id, !selected.visible),
                  `Đã ${visibilityAction.toLocaleLowerCase('vi')} ${draft?.name ?? selected.name}.`,
                )} />
              <Button className="admin-secondary-button" label="Hủy" variant="ghost"
                onClick={() => show(draft
                  ? { kind: 'edit', id: selected.id, draft: { ...draft, visible: selected.visible } }
                  : { kind: 'list' })} />
            </div>
          </section>
        ) : (
          <CatalogForm key={selected?.id ?? 'new'} section={section} entry={selected && draft ? { ...draft, id: selected.id } : selected} entries={entries}
            onSave={details => {
              if (selected && selected.visible !== details.visible) {
                show({ kind: 'visibility', id: selected.id, draft: details });
                return;
              }
              update(saveCatalogEntry(entries, details, selected?.id), `Đã lưu ${details.name}.`);
            }}
            onCancel={() => show({ kind: 'list' })} />
        )}
      </AdminLayout>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
