import { useCallback, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { OrderLoadError, OrderLoading, OrderPagination } from '../orders/OrderControls';
import { formatOrderPrice, orderErrorMessage } from '../orders/orderPresentation';
import { ordersApi } from '../orders/orders.api';
import type { SellablePackage } from '../orders/orders.api';
import { useOrderResource } from '../orders/useOrderResource';
import { canCreatePackageOrder } from './orders';
import type { CounterCustomer } from './orders';
import { staffOrderPath, staffOrdersPath } from './routes';

export function CreateOrder({ customer = null }: { customer?: CounterCustomer | null }) {
  const { unauthorized } = useAuth();
  const submitting = useRef(false);
  const [selected, setSelected] = useState<SellablePackage | null>(null);
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(false);
  const [needsOrderCheck, setNeedsOrderCheck] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(() => ordersApi.sellablePackages(page), [page]);
  const { state, retry } = useOrderResource(load);
  const canSubmit = canCreatePackageOrder(customer, selected);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || needsOrderCheck || !canSubmit || !customer || !selected) return;
    submitting.current = true;
    setPending(true);
    setError('');
    try {
      const order = await ordersApi.createPackage(customer.id, selected.id);
      window.location.replace(staffOrderPath(order.id));
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) unauthorized();
      const uncertain = !(cause instanceof ApiError) || cause.status === 0 || cause.status >= 500 || cause.code === 'INVALID_RESPONSE';
      setPending(false);
      if (uncertain) {
        setNeedsOrderCheck(true);
        setError('Chưa xác định được kết quả lập đơn. Vui lòng kiểm tra danh sách đơn hàng trước khi lập lại.');
        return;
      }
      submitting.current = false;
      setError(cause.status === 404 ? 'Khách hàng hoặc gói liệu trình không còn khả dụng.' : orderErrorMessage(cause));
    }
  }

  return (
    <form className="staff-form-grid" onSubmit={submit} noValidate>
      <Stack className="staff-form-sections">
        <section className="staff-panel" aria-labelledby="staff-customer-heading">
          <Heading level={2} id="staff-customer-heading">Khách hàng</Heading>
          {customer ? (
            <p><strong>{customer.name}</strong> · {customer.email}{customer.phone && ` · ${customer.phone}`}</p>
          ) : (
            <>
              <label className="staff-field">Tìm khách hàng theo tên, email hoặc số điện thoại
                <input type="search" disabled aria-describedby="staff-customer-unavailable" />
              </label>
              <p id="staff-customer-unavailable">Tra cứu khách hàng chưa khả dụng cho nhân viên. Cần chọn được khách hàng hợp lệ để lập đơn.</p>
            </>
          )}
        </section>
        <fieldset className="staff-panel staff-choices">
          <legend className="admin-sr-only">Chọn gói liệu trình</legend>
          <Heading level={2}>Gói liệu trình</Heading>
          {state.status === 'loading' && <OrderLoading label="Đang tải gói liệu trình…" />}
          {state.status === 'error' && <OrderLoadError error={state.error} buttonClass="staff-secondary" onRetry={retry} />}
          {state.status === 'ready' && (
            <>
              {state.data.items.length === 0 && <p role="status">Chưa có gói liệu trình đang bán trên trang này.</p>}
              {state.data.items.map(item => (
                <label className="staff-choice" key={item.id}>
                  <input type="radio" name="package" value={item.id} checked={item.id === selected?.id} disabled={pending || needsOrderCheck}
                    onChange={() => { setSelected(item); setError(''); }} />
                  <Stack className="staff-choice-copy">
                    <strong>{item.name}</strong>
                    <small>{item.sessions} buổi · {item.minutes} phút/buổi · {item.category} · Hạn {item.validityDays} ngày</small>
                  </Stack>
                  <strong className="staff-price">{formatOrderPrice(item.price)}</strong>
                </label>
              ))}
              <OrderPagination {...state.data} onPage={setPage} buttonClass="staff-secondary" label="Trang gói liệu trình" />
            </>
          )}
        </fieldset>
      </Stack>
      <aside className="staff-panel staff-summary" aria-labelledby="staff-summary-heading">
        <Heading level={2} id="staff-summary-heading">Tóm tắt đơn hàng</Heading>
        <dl className="staff-facts">
          <div><dt>Khách hàng</dt><dd>{customer?.name ?? 'Chưa chọn'}</dd></div>
          <div><dt>Gói liệu trình</dt><dd>{selected?.name ?? 'Chưa chọn'}</dd></div>
          <div><dt>Số buổi</dt><dd>{selected ? `${selected.sessions} buổi` : '—'}</dd></div>
        </dl>
        <Stack direction="horizontal" className="staff-total">
          <strong>Tổng dự kiến</strong><strong>{selected ? formatOrderPrice(selected.price) : '—'}</strong>
        </Stack>
        {error && <p className="staff-error" role="alert">{error}</p>}
        <Stack direction="horizontal" className="staff-actions">
          <Button className="staff-primary" variant="primary" label={pending ? 'Đang lập đơn…' : 'Xác nhận lập đơn'}
            type="submit" isLoading={pending} isDisabled={!canSubmit || needsOrderCheck} />
          <Button className="staff-secondary" href={staffOrdersPath} label="Về danh sách đơn hàng" />
        </Stack>
      </aside>
    </form>
  );
}
