import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { formatPrice } from '../catalog/format';
import { createPackageOrder, listSellablePackages, orderErrorMessage, searchCustomers } from './orders.api';
import type { SellablePackage } from './orders.api';
import type { CounterCustomer } from './orders';
import { staffOrderPath, staffOrdersPath } from './routes';
import { OrderStatusBadge } from './OrderList';

/** QLDA-52: counter sells a package — customer lookup (GET /orders/customers), packages on sale, POST /orders/packages. */
export function CreateOrder({ onUnauthorized }: { onUnauthorized: (error: unknown) => boolean }) {
  const searchRef = useRef<HTMLInputElement>(null);
  const changeCustomerRef = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ status: 'loading' | 'ready' | 'error'; items: CounterCustomer[] }>({ status: 'loading', items: [] });
  const [customer, setCustomer] = useState<CounterCustomer | null>(null);
  const [packages, setPackages] = useState<{ status: 'loading' | 'ready' | 'error'; items: SellablePackage[] }>({ status: 'loading', items: [] });
  const [packagesAttempt, setPackagesAttempt] = useState(0);
  const [packageId, setPackageId] = useState('');
  const [errors, setErrors] = useState<{ customer?: string; package?: string; save?: string }>({});
  const [pending, setPending] = useState(false);
  const selected = packages.items.find(item => item.id === packageId);

  useEffect(() => {
    if (customer) return;
    let active = true;
    const timer = setTimeout(() => {
      setResults(previous => ({ ...previous, status: 'loading' }));
      searchCustomers(query).then(items => { if (active) setResults({ status: 'ready', items }); })
        .catch(error => { if (active && !onUnauthorized(error)) setResults({ status: 'error', items: [] }); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [query, customer, onUnauthorized]);

  useEffect(() => {
    let active = true;
    setPackages({ status: 'loading', items: [] });
    listSellablePackages().then(items => { if (active) setPackages({ status: 'ready', items }); })
      .catch(() => { if (active) setPackages({ status: 'error', items: [] }); });
    return () => { active = false; };
  }, [packagesAttempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (!customer || !selected) {
      setErrors({ customer: customer ? undefined : 'Vui lòng chọn khách hàng.', package: selected ? undefined : 'Vui lòng chọn gói liệu trình.' });
      if (!customer) searchRef.current?.focus();
      else event.currentTarget.querySelector<HTMLInputElement>('input[name="package"]')?.focus();
      return;
    }
    submitting.current = true;
    setPending(true);
    try {
      const order = await createPackageOrder(customer.id, selected.id);
      window.location.replace(staffOrderPath(order.id));
    } catch (error) {
      submitting.current = false;
      setPending(false);
      if (!onUnauthorized(error)) setErrors({ save: orderErrorMessage(error) });
    }
  }

  return (
    <form className="staff-form-grid" onSubmit={submit} noValidate>
      <div className="staff-form-sections">
        <section className="staff-panel" aria-labelledby="staff-customer-heading">
          <Heading level={2} id="staff-customer-heading">Khách hàng</Heading>
          {customer ? (
            <div className="staff-selected-customer">
              <div><strong>{customer.fullName}</strong><p>{customer.email}{customer.phone && ` · ${customer.phone}`}</p></div>
              <Button ref={changeCustomerRef} label="Đổi khách hàng" className="staff-secondary" onClick={() => {
                setCustomer(null);
                setQuery('');
                requestAnimationFrame(() => searchRef.current?.focus());
              }} />
            </div>
          ) : (
            <>
              <label className="staff-field">Tìm khách hàng theo tên, email hoặc số điện thoại
                <input ref={searchRef} type="search" autoComplete="off" maxLength={100} value={query} aria-invalid={Boolean(errors.customer)}
                  aria-describedby={errors.customer ? 'staff-customer-error' : undefined}
                  onChange={event => setQuery(event.target.value)} />
              </label>
              {errors.customer && <p className="staff-error" id="staff-customer-error" role="alert">{errors.customer}</p>}
              <div className="staff-customer-results" aria-label="Kết quả tìm khách hàng" aria-busy={results.status === 'loading'}>
                {results.items.map(item => (
                  <button className="staff-customer-option" type="button" key={item.id} onClick={() => {
                    setCustomer(item);
                    setErrors(previous => ({ ...previous, customer: undefined, save: undefined }));
                    requestAnimationFrame(() => changeCustomerRef.current?.focus());
                  }}>
                    <strong>{item.fullName}</strong><span>{item.email}{item.phone && ` · ${item.phone}`}</span>
                  </button>
                ))}
                {results.status === 'loading' && <p className="staff-empty" role="status">Đang tìm khách hàng…</p>}
                {results.status === 'error' && <p className="staff-error" role="alert">Chưa tải được danh sách khách hàng. Hãy thử gõ lại.</p>}
                {results.status === 'ready' && results.items.length === 0 && <p className="staff-empty" role="status">Không tìm thấy khách hàng đang hoạt động phù hợp.</p>}
              </div>
            </>
          )}
        </section>
        <fieldset className="staff-panel staff-choices" aria-describedby={errors.package ? 'staff-package-error' : undefined} aria-busy={packages.status === 'loading'}>
          <legend className="admin-sr-only">Chọn gói liệu trình</legend>
          <Heading level={2}>Gói liệu trình</Heading>
          {errors.package && <p className="staff-error" id="staff-package-error" role="alert">{errors.package}</p>}
          {packages.status === 'loading' && <p className="staff-empty" role="status">Đang tải gói đang bán…</p>}
          {packages.status === 'error' && <div role="alert"><p className="staff-error">Chưa tải được danh sách gói.</p>
            <Button className="staff-secondary" label="Thử lại" onClick={() => setPackagesAttempt(value => value + 1)} /></div>}
          {packages.status === 'ready' && packages.items.length === 0 && <p className="staff-empty">Hiện chưa có gói liệu trình nào đang bán.</p>}
          {packages.items.map(item => (
            <label className="staff-choice" key={item.id}>
              <input type="radio" name="package" value={item.id} checked={item.id === packageId} aria-invalid={Boolean(errors.package)}
                onChange={() => {
                  setPackageId(item.id);
                  setErrors(previous => ({ ...previous, package: undefined, save: undefined }));
                }} />
              <span className="staff-choice-copy"><strong>{item.name}</strong><span>{item.sessions} buổi · {item.serviceName}</span></span>
              <span className="staff-price">{formatPrice(item.priceValue)}</span>
            </label>
          ))}
        </fieldset>
      </div>
      <aside className="staff-panel staff-summary" aria-labelledby="staff-summary-heading">
        <Heading level={2} id="staff-summary-heading">Tóm tắt đơn hàng</Heading>
        <dl className="staff-facts">
          <div><dt>Khách hàng</dt><dd>{customer?.fullName ?? 'Chưa chọn'}</dd></div>
          <div><dt>Gói liệu trình</dt><dd>{selected?.name ?? 'Chưa chọn'}</dd></div>
          <div><dt>Số buổi</dt><dd>{selected ? `${selected.sessions} buổi` : '—'}</dd></div>
          <div><dt>Giá gói</dt><dd>{selected ? formatPrice(selected.priceValue) : '—'}</dd></div>
        </dl>
        <div className="staff-total"><span>Tổng cần thu</span><strong>{selected ? formatPrice(selected.priceValue) : '—'}</strong></div>
        <OrderStatusBadge status="PENDING" />
        <p className="staff-payment-note">Giá được hệ thống lấy lại từ danh mục khi lập đơn.</p>
        {errors.save && <p className="staff-error" role="alert">{errors.save}</p>}
        <div className="staff-actions">
          <Button className="staff-primary" variant="primary" label={pending ? 'Đang lập đơn…' : 'Xác nhận lập đơn'} type="submit" isDisabled={pending} />
          <Button className="staff-secondary" href={staffOrdersPath} label="Về danh sách đơn hàng" />
        </div>
      </aside>
    </form>
  );
}
