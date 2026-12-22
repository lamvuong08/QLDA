import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { OrderLoadError, OrderLoading, OrderPagination } from '../orders/OrderControls';
import { formatOrderPrice, orderErrorMessage } from '../orders/orderPresentation';
import { ordersApi } from '../orders/orders.api';
import type { OrderCustomer, SellablePackage } from '../orders/orders.api';
import { useOrderResource } from '../orders/useOrderResource';
import { canCreatePackageOrder } from './orders';
import { staffOrderPath, staffOrdersPath } from './routes';

export function CreateOrder() {
  const { unauthorized } = useAuth();
  const submitting = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const changeCustomerRef = useRef<HTMLButtonElement>(null);
  const [customer, setCustomer] = useState<OrderCustomer | null>(null);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<SellablePackage | null>(null);
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(false);
  const [needsOrderCheck, setNeedsOrderCheck] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(() => ordersApi.sellablePackages(page), [page]);
  const { state, retry } = useOrderResource(load);
  const term = query.trim();
  const searchCustomers = useCallback((_: () => boolean, signal: AbortSignal) =>
    ordersApi.searchCustomers(search, signal), [search]);
  const customers = useOrderResource(!customer && term && term === search ? searchCustomers : null);
  const canSubmit = canCreatePackageOrder(customer, selected);

  useEffect(() => {
    if (customer || term === search) return;
    const timer = window.setTimeout(() => setSearch(term), 350);
    return () => window.clearTimeout(timer);
  }, [customer, term, search]);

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
            <div className="staff-selected-customer">
              <div><strong>{customer.name}</strong><p>{customer.email}{customer.phone && ` · ${customer.phone}`}</p></div>
              <Button ref={changeCustomerRef} className="staff-secondary" label="Đổi khách hàng" isDisabled={pending || needsOrderCheck}
                onClick={() => {
                  setCustomer(null);
                  setQuery('');
                  setSearch('');
                  setError('');
                  requestAnimationFrame(() => searchRef.current?.focus());
                }} />
            </div>
          ) : (
            <>
              <label className="staff-field">Tìm khách hàng theo tên, email hoặc số điện thoại
                <input ref={searchRef} type="search" autoComplete="off" maxLength={100} value={query}
                  onChange={event => setQuery(event.target.value)} />
              </label>
              {term && <div className="staff-customer-results" aria-label="Kết quả tìm khách hàng" aria-busy={customers.state.status === 'loading'}>
                {customers.state.status === 'loading' && <OrderLoading label="Đang tìm khách hàng…" />}
                {customers.state.status === 'error' && <OrderLoadError error={customers.state.error} buttonClass="staff-secondary" onRetry={customers.retry} />}
                {customers.state.status === 'ready' && (customers.state.data.length
                  ? customers.state.data.map(item => <button className="staff-customer-option" type="button" key={item.id} onClick={() => {
                    setCustomer(item);
                    setError('');
                    requestAnimationFrame(() => changeCustomerRef.current?.focus());
                  }}>
                    <strong>{item.name}</strong><span>{item.email}{item.phone && ` · ${item.phone}`}</span>
                  </button>)
                  : <p className="staff-empty" role="status">Không tìm thấy khách hàng đang hoạt động phù hợp.</p>)}
              </div>}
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
