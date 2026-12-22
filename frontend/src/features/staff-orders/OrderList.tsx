import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Stack } from '@astryxdesign/core/Stack';
import { Plus, Search } from 'lucide-react';
import { OrderFilters, OrderLoadError, OrderLoading, OrderPagination } from '../orders/OrderControls';
import { displayOrderCode, formatOrderDate, formatOrderPrice } from '../orders/orderPresentation';
import { normalizeOrderSearch, ordersApi, orderStatusLabels, paymentMethodLabels } from '../orders/orders.api';
import type { Order, OrderStatus } from '../orders/orders.api';
import { useOrderList } from '../orders/useOrderList';
import { useOrderResource } from '../orders/useOrderResource';
import { createStaffOrderPath, staffOrderPath } from './routes';

const badgeVariants = { PENDING: 'warning', CONFIRMED: 'success', CANCELLED: 'error' } as const;

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={badgeVariants[status]} label={orderStatusLabels[status]} />;
}

function OrderPaymentMethod({ order }: { order: Order }) {
  const [requested, setRequested] = useState(false);
  const load = useCallback(() => ordersApi.detail(order.id), [order.id]);
  const { state, retry } = useOrderResource(requested ? load : null);
  if (order.status !== 'CONFIRMED') return null;
  if (!requested) return <Button variant="ghost" size="sm" label="Xem phương thức" onClick={() => setRequested(true)} />;
  if (state.status === 'loading') return <OrderLoading label="Đang tải phương thức…" />;
  if (state.status === 'error') return <OrderLoadError error={state.error} onRetry={retry} buttonClass="staff-secondary" />;
  return <small>{state.data.payment ? paymentMethodLabels[state.data.payment.method] : 'Chưa có thông tin thanh toán'}</small>;
}

export function OrderList() {
  const { state, retry, filters, changeFilters, invalidDates, setPage, search, changeSearch } = useOrderList('staff');
  const [query, setQuery] = useState('');
  const term = normalizeOrderSearch(query);

  useEffect(() => {
    if (term === search) return;
    const timer = window.setTimeout(() => changeSearch(term), 350);
    return () => window.clearTimeout(timer);
  }, [term, search, changeSearch]);

  return (
    <>
      <Stack direction="horizontal" className="staff-toolbar">
        <label className="staff-search">
          <span className="admin-sr-only">Tìm đơn theo mã đơn, tên khách, email hoặc số điện thoại</span>
          <Search size={18} aria-hidden="true" />
          <input type="search" placeholder="Mã đơn, tên khách, email hoặc SĐT" maxLength={100} value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <Button className="staff-primary" variant="primary" href={createStaffOrderPath} label="Lập đơn bán gói" icon={<Icon icon={Plus} size="sm" />} />
      </Stack>
      <OrderFilters value={filters} onChange={changeFilters} />
      {invalidDates ? <p role="alert">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>
        : term !== search || state.status === 'loading' ? <section className="staff-panel"><OrderLoading label="Đang tải đơn hàng…" /></section>
        : state.status === 'error' ? <section className="staff-panel"><OrderLoadError error={state.error} onRetry={retry} buttonClass="staff-secondary" /></section>
        : <>
          <section className="staff-panel staff-order-table" aria-label="Danh sách đơn hàng">
            <p className="staff-list-count" role="status">
              {state.data.total} đơn hàng
            </p>
            {state.data.items.length > 0 ? (
              <table className="admin-table" role="table" aria-label="Đơn hàng">
                <thead role="rowgroup"><tr role="row">
                  <th role="columnheader" scope="col">Mã đơn</th>
                  <th role="columnheader" scope="col">Khách hàng</th>
                  <th role="columnheader" scope="col">Hạng mục</th>
                  <th role="columnheader" scope="col">Tổng tiền</th>
                  <th role="columnheader" scope="col">Ngày tạo</th>
                  <th role="columnheader" scope="col">Thanh toán</th>
                  <th role="columnheader" scope="col">Thao tác</th>
                </tr></thead>
                <tbody role="rowgroup">
                  {state.data.items.map(order => (
                    <tr key={order.id} role="row">
                      <td role="cell" data-label="Mã đơn"><strong>{displayOrderCode(order)}</strong></td>
                      <td role="cell" data-label="Khách hàng">{order.customer.name}</td>
                      <td role="cell" data-label="Hạng mục">{order.items.map(item => item.name).join(', ') || '—'}</td>
                      <td role="cell" data-label="Tổng tiền"><strong className="staff-price">{formatOrderPrice(order.total)}</strong></td>
                      <td role="cell" data-label="Ngày tạo"><time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time></td>
                      <td role="cell" data-label="Thanh toán">
                        <Stack gap={1} align="start"><OrderStatusBadge status={order.status} /><OrderPaymentMethod order={order} /></Stack>
                      </td>
                      <td role="cell" data-label="Thao tác">
                        <Stack direction="horizontal" className="staff-row-actions">
                          <a href={staffOrderPath(order.id)} aria-label={`Xem chi tiết ${displayOrderCode(order)}`}>Chi tiết</a>
                          {order.status === 'PENDING' && <a href={staffOrderPath(order.id, 'thanh-toan')} aria-label={`Xác nhận thu tiền ${displayOrderCode(order)}`}>Thu tiền</a>}
                        </Stack>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="staff-empty">Không có đơn hàng phù hợp.</p>}
          </section>
          <OrderPagination {...state.data} onPage={setPage} buttonClass="staff-secondary" label="Trang đơn hàng" />
        </>}
    </>
  );
}
