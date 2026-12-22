import { useState } from 'react';
import type { ReactNode } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Eye, EyeOff, FileText, Pencil, Plus, Search } from 'lucide-react';
import { OrderPagination } from '../orders/OrderControls';
import { defaultFaqFilters, defaultLogFilters, faqCategories, filterFaqs, filterInteractions, formatInteractionTime, logStatuses, paginate, rowsPerPage } from './adminChatbot';
import type { FaqEntry, Interaction } from './adminChatbot';

type FaqAction = 'detail' | 'edit' | 'visibility';
const visibilityOptions = { shown: 'Đang hiển thị', hidden: 'Đã ẩn' };
const logVariants = { success: 'success', outside: 'neutral', error: 'error' } as const;

export function InteractionBadge({ status }: { status: Interaction['status'] }) {
  return <Badge label={logStatuses[status]} variant={logVariants[status]} />;
}

function SearchField({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="admin-search">
    <Icon icon={Search} size="sm" />
    <input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={event => onChange(event.currentTarget.value)} />
  </label>;
}

function Filter({ label, value, options, onChange }: { label: string; value: string; options: Record<string, string>; onChange: (value: string) => void }) {
  return <label className="admin-toolbar-filter">
    <Text className="admin-sr-only">{label}</Text>
    <select value={value} onChange={event => onChange(event.currentTarget.value)}>
      <option value="">Tất cả {label.toLocaleLowerCase('vi')}</option>
      {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  </label>;
}

function ColumnHeadings({ labels }: { labels: readonly string[] }) {
  return <thead role="rowgroup"><tr role="row">{labels.map(label => <th key={label} role="columnheader" scope="col">{label}</th>)}</tr></thead>;
}

function EmptyResults({ filtered, message, children }: { filtered: boolean; message: string; children?: ReactNode }) {
  return <Stack className="admin-empty" role="status" align="center" gap={2}>
    <Text as="p">{filtered ? 'Không tìm thấy kết quả phù hợp.' : message}</Text>
    {!filtered && children}
  </Stack>;
}

export function ChatbotTableLoading() {
  return <Stack className="admin-card assistant-loading" role="status" aria-label="Đang tải dữ liệu" gap={3}>
    <Text as="p">Đang tải dữ liệu…</Text>
    {[0, 1, 2, 3].map(row => <Stack className="assistant-loading-row" key={row} direction="horizontal" gap={4} aria-hidden="true">
      <Skeleton width="14%" height="1rem" /><Skeleton width="48%" height="1rem" /><Skeleton width="24%" height="1rem" />
    </Stack>)}
  </Stack>;
}

export function FaqTab({ entries, onAdd, onEntry }: {
  entries: FaqEntry[]; onAdd: () => void; onEntry: (kind: FaqAction, entry: FaqEntry) => void;
}) {
  const [filters, setFilters] = useState(defaultFaqFilters);
  const [requestedPage, setPage] = useState(1);
  const { rows, page, offset, total } = paginate(filterFaqs(entries, filters), requestedPage);
  const filtered = Boolean(filters.query.trim() || filters.category || filters.visible);
  function apply(next: typeof filters) { setFilters(next); setPage(1); }

  return <>
    <Stack className="admin-toolbar assistant-toolbar">
      <SearchField value={filters.query} placeholder="Tìm câu hỏi hoặc nội dung trả lời..." onChange={query => apply({ ...filters, query })} />
      <Filter label="Danh mục" value={filters.category} options={faqCategories} onChange={category => apply({ ...filters, category })} />
      <Filter label="Trạng thái" value={filters.visible} options={visibilityOptions} onChange={visible => apply({ ...filters, visible })} />
      {filtered && <Button className="admin-secondary-button" label="Xóa bộ lọc" variant="ghost" onClick={() => apply(defaultFaqFilters)} />}
      <Button className="admin-create-button" label="Thêm câu hỏi" variant="primary" icon={<Icon icon={Plus} size="sm" />} onClick={onAdd} />
    </Stack>
    <section className="admin-card assistant-list" aria-label="Danh sách câu hỏi">
      <Text as="p" className="admin-result-count assistant-result-count" role="status">{total} câu hỏi</Text>
      {rows.length ? <table className="admin-table assistant-table assistant-faq-table" role="table" aria-label="Câu hỏi thường gặp">
        <ColumnHeadings labels={['STT', 'Câu hỏi', 'Danh mục', 'Trạng thái', 'Cập nhật gần nhất', 'Thao tác']} />
        <tbody role="rowgroup">{rows.map((entry, index) => <tr key={entry.id} role="row">
          <td role="cell" data-label="STT">{offset + index + 1}</td>
          <td role="cell" data-label="Câu hỏi"><Stack gap={1}><Text className="assistant-preview">{entry.question}</Text>
            <Text className="assistant-preview assistant-answer-preview">{entry.answer}</Text></Stack></td>
          <td role="cell" data-label="Danh mục"><Badge variant="blue" label={faqCategories[entry.category]} /></td>
          <td role="cell" data-label="Trạng thái"><Badge variant={entry.visible ? 'success' : 'neutral'}
            label={entry.visible ? visibilityOptions.shown : visibilityOptions.hidden} /></td>
          <td role="cell" data-label="Cập nhật gần nhất"><time dateTime={entry.updatedAt}>{formatInteractionTime(entry.updatedAt)}</time></td>
          <td role="cell" data-label="Thao tác">
            <Stack className="admin-row-actions" direction="horizontal">
              <Button isIconOnly variant="ghost" tooltip="Xem chi tiết" label={`Xem chi tiết: ${entry.question}`} icon={<Icon icon={FileText} size="sm" />}
                onClick={() => onEntry('detail', entry)} />
              <Button isIconOnly variant="ghost" tooltip="Chỉnh sửa" label={`Chỉnh sửa: ${entry.question}`} icon={<Icon icon={Pencil} size="sm" />}
                onClick={() => onEntry('edit', entry)} />
              <Button isIconOnly variant="ghost" tooltip={entry.visible ? 'Ẩn câu hỏi' : 'Hiện lại'} label={`${entry.visible ? 'Ẩn câu hỏi' : 'Hiện lại'}: ${entry.question}`}
                icon={<Icon icon={entry.visible ? EyeOff : Eye} size="sm" />} onClick={() => onEntry('visibility', entry)} />
            </Stack>
          </td>
        </tr>)}</tbody>
      </table> : <EmptyResults filtered={filtered} message="Chưa có câu hỏi nào.">
        <Text as="p">Thêm câu hỏi đầu tiên để xây dựng nội dung tư vấn.</Text>
      </EmptyResults>}
      <OrderPagination page={page} limit={rowsPerPage} total={total} onPage={setPage} buttonClass="admin-secondary-button" label="Trang câu hỏi" />
    </section>
  </>;
}

export function LogsTab({ entries, onSelect }: { entries: Interaction[]; onSelect: (entry: Interaction) => void }) {
  const [filters, setFilters] = useState(defaultLogFilters);
  const [requestedPage, setPage] = useState(1);
  const invalidRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const { rows, page, total } = paginate(invalidRange ? [] : filterInteractions(entries, filters), requestedPage);
  const filtered = Boolean(filters.query.trim() || filters.status || filters.from || filters.to);
  function apply(next: typeof filters) { setFilters(next); setPage(1); }

  return <>
    <Stack className="admin-toolbar assistant-toolbar">
      <SearchField value={filters.query} placeholder="Tìm nội dung hoặc mã tương tác..." onChange={query => apply({ ...filters, query })} />
      <Filter label="Trạng thái" value={filters.status} options={logStatuses} onChange={status => apply({ ...filters, status })} />
      <label className="assistant-date">Từ ngày <input type="date" value={filters.from} onChange={event => apply({ ...filters, from: event.currentTarget.value })} /></label>
      <label className="assistant-date">Đến ngày <input type="date" value={filters.to} onChange={event => apply({ ...filters, to: event.currentTarget.value })}
        aria-invalid={invalidRange} aria-describedby={invalidRange ? 'assistant-date-error' : undefined} /></label>
      {filtered && <Button className="admin-secondary-button" label="Xóa bộ lọc" variant="ghost" onClick={() => apply(defaultLogFilters)} />}
    </Stack>
    {invalidRange && <Text id="assistant-date-error" as="p" role="alert" className="assistant-error">Ngày kết thúc phải từ ngày bắt đầu trở đi.</Text>}
    <section className="admin-card assistant-list" aria-label="Danh sách tương tác">
      <Text as="p" className="admin-result-count assistant-result-count" role="status">{total} lượt tương tác</Text>
      {rows.length ? <table className="admin-table assistant-table assistant-log-table" role="table" aria-label="Nhật ký tương tác">
        <ColumnHeadings labels={['Mã tương tác', 'Thời gian', 'Nội dung câu hỏi', 'Trạng thái', 'Thời gian phản hồi', 'Thao tác']} />
        <tbody role="rowgroup">{rows.map(entry => <tr key={entry.code} role="row" onClick={() => onSelect(entry)}>
          <td role="cell" data-label="Mã tương tác">{entry.code}</td>
          <td role="cell" data-label="Thời gian"><time dateTime={entry.time}>{formatInteractionTime(entry.time)}</time></td>
          <td role="cell" data-label="Nội dung câu hỏi"><Text className="assistant-preview">{entry.question}</Text></td>
          <td role="cell" data-label="Trạng thái"><InteractionBadge status={entry.status} /></td>
          <td role="cell" data-label="Thời gian phản hồi">{entry.durationMs === undefined ? '—' : `${entry.durationMs} ms`}</td>
          <td role="cell" data-label="Thao tác"><Stack className="admin-row-actions" direction="horizontal">
            <Button isIconOnly variant="ghost" tooltip="Xem chi tiết" label={`Xem chi tiết tương tác ${entry.code}`} icon={<Icon icon={FileText} size="sm" />}
              onClick={event => { event.stopPropagation(); onSelect(entry); }} />
          </Stack></td>
        </tr>)}</tbody>
      </table> : <EmptyResults filtered={filtered} message="Chưa có lượt tương tác nào." />}
      <OrderPagination page={page} limit={rowsPerPage} total={total} onPage={setPage} buttonClass="admin-secondary-button" label="Trang nhật ký" />
    </section>
  </>;
}
