import { Button } from '@astryxdesign/core/Button';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Stack } from '@astryxdesign/core/Stack';
import { orderStatusLabels } from './orders.api';
import type { OrderStatus } from './orders.api';
import { orderErrorMessage } from './orderPresentation';
import '../../styles/orders.css';

export type OrderFiltersValue = { status: OrderStatus | ''; from: string; to: string };
export const initialOrderFilters: OrderFiltersValue = { status: '', from: '', to: '' };

export function OrderFilters({ value, onChange }: { value: OrderFiltersValue; onChange: (value: OrderFiltersValue) => void }) {
  return <Stack direction="horizontal" className="order-filters">
    <label>Trạng thái
      <select value={value.status} onChange={event => onChange({ ...value, status: event.target.value as OrderFiltersValue['status'] })}>
        <option value="">Tất cả trạng thái</option>
        {Object.entries(orderStatusLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
      </select>
    </label>
    <label>Từ ngày
      <input type="date" value={value.from} onChange={event => onChange({ ...value, from: event.target.value })} />
    </label>
    <label>Đến ngày
      <input type="date" value={value.to} onChange={event => onChange({ ...value, to: event.target.value })} />
    </label>
  </Stack>;
}

export function OrderPagination({ page, limit, total, onPage, buttonClass, label }: {
  page: number; limit: number; total: number; onPage: (page: number) => void; buttonClass: string; label: string;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (page === 1 && pages === 1) return null;
  return <nav className="order-pagination" aria-label={label}>
    <Button className={buttonClass} label="Trang trước" onClick={() => onPage(page - 1)} isDisabled={page === 1} />
    <p role="status">Trang {page} / {Math.max(page, pages)}</p>
    <Button className={buttonClass} label="Trang sau" onClick={() => onPage(page + 1)} isDisabled={page >= pages} />
  </nav>;
}

export function OrderLoading({ label }: { label: string }) {
  return <Spinner label={label} aria-label={label} />;
}

export function OrderLoadError({ error, onRetry, buttonClass }: { error: unknown; onRetry?: () => void; buttonClass: string }) {
  return <Stack align="start" gap={2}>
    <p role="alert">{orderErrorMessage(error)}</p>
    {onRetry && <Button className={buttonClass} label="Thử lại" onClick={onRetry} />}
  </Stack>;
}
