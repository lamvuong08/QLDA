import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { formatPrice } from '../catalog/format';
import { treatmentPackages } from '../packages/data';
import { counterCustomers, createCounterOrder } from './mockOrders';
import { findCustomers } from './orders';
import { staffOrderPath, staffOrdersPath } from './routes';
import { OrderStatusBadge } from './OrderList';

export function CreateOrder({ staffId }: { staffId: number }) {
  const searchRef = useRef<HTMLInputElement>(null);
  const changeCustomerRef = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  const [query, setQuery] = useState('');
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [packageId, setPackageId] = useState('');
  const [errors, setErrors] = useState<{ customer?: string; package?: string; save?: string }>({});
  const [pending, setPending] = useState(false);
  const customer = counterCustomers.find(item => item.id === customerId);
  const selected = treatmentPackages.find(item => item.id === packageId);
  const results = findCustomers(counterCustomers, query);

  function submit(event: FormEvent<HTMLFormElement>) {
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
      const order = createCounterOrder(staffId, customer.id, selected.id);
      window.location.replace(staffOrderPath(order.id));
    } catch {
      submitting.current = false;
      setPending(false);
      setErrors({ save: 'Chưa lưu được đơn hàng minh họa. Vui lòng thử lại.' });
    }
  }

  return (
    <form className="staff-form-grid" onSubmit={submit} noValidate>
      <div className="staff-form-sections">
        <section className="staff-panel" aria-labelledby="staff-customer-heading">
          <Heading level={2} id="staff-customer-heading">Khách hàng</Heading>
          {customer ? (
            <div className="staff-selected-customer">
              <div><strong>{customer.fullName}</strong><p>{customer.email} · {customer.phone}</p></div>
              <Button ref={changeCustomerRef} label="Đổi khách hàng" className="staff-secondary" onClick={() => {
                setCustomerId(null);
                setQuery('');
                requestAnimationFrame(() => searchRef.current?.focus());
              }} />
            </div>
          ) : (
            <>
              <label className="staff-field">Tìm khách hàng theo tên, email hoặc số điện thoại
                <input ref={searchRef} type="search" autoComplete="off" value={query} aria-invalid={Boolean(errors.customer)}
                  aria-describedby={errors.customer ? 'staff-customer-error' : undefined}
                  onChange={event => setQuery(event.target.value)} />
              </label>
              {errors.customer && <p className="staff-error" id="staff-customer-error" role="alert">{errors.customer}</p>}
              <div className="staff-customer-results" aria-label="Kết quả tìm khách hàng">
                {results.map(item => (
                  <button className="staff-customer-option" type="button" key={item.id} onClick={() => {
                    setCustomerId(item.id);
                    setErrors(previous => ({ ...previous, customer: undefined, save: undefined }));
                    requestAnimationFrame(() => changeCustomerRef.current?.focus());
                  }}>
                    <strong>{item.fullName}</strong><span>{item.email} · {item.phone}</span>
                  </button>
                ))}
                {results.length === 0 && <p className="staff-empty" role="status">Không tìm thấy khách hàng phù hợp.</p>}
              </div>
            </>
          )}
        </section>
        <fieldset className="staff-panel staff-choices" aria-describedby={errors.package ? 'staff-package-error' : undefined}>
          <legend className="admin-sr-only">Chọn gói liệu trình</legend>
          <Heading level={2}>Gói liệu trình</Heading>
          {errors.package && <p className="staff-error" id="staff-package-error" role="alert">{errors.package}</p>}
          {treatmentPackages.map(item => (
            <label className="staff-choice" key={item.id}>
              <input type="radio" name="package" value={item.id} checked={item.id === packageId} aria-invalid={Boolean(errors.package)}
                onChange={() => {
                  setPackageId(item.id);
                  setErrors(previous => ({ ...previous, package: undefined, save: undefined }));
                }} />
              <span className="staff-choice-copy"><strong>{item.name}</strong><span>{item.sessions} buổi · {item.categoryName}</span></span>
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
        {errors.save && <p className="staff-error" role="alert">{errors.save}</p>}
        <div className="staff-actions">
          <Button className="staff-primary" variant="primary" label={pending ? 'Đang lập đơn…' : 'Xác nhận lập đơn'} type="submit" isDisabled={pending} />
          <Button className="staff-secondary" href={staffOrdersPath} label="Về danh sách đơn hàng" />
        </div>
      </aside>
    </form>
  );
}
