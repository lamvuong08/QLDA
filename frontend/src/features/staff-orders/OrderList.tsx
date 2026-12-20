import { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Plus, Search } from 'lucide-react';
import { formatPrice } from '../catalog/format';
import { listCounterOrders, orderErrorMessage } from './orders.api';
import type { OrderPage } from './orders.api';
import { orderStatusLabels } from './orders';
import type { OrderStatus } from './orders';
import { createStaffOrderPath, staffOrderPath } from './routes';

const badgeVariants = { PENDING: 'warning', PAID: 'success', CANCELLED: 'error' } as const;
type StatusFilter = 'ALL' | OrderStatus;

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={badgeVariants[status]} label={orderStatusLabels[status]} />;
}

/** QLDA-52: counter order list from GET /api/orders (search, status filter and paging on the server). */
export function OrderList({ onUnauthorized }: { onUnauthorized: (error: unknown) => boolean }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'error'; data: OrderPage | null; error: string }>({ status: 'loading', data: null, error: '' });

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(query); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setState(previous => ({ ...previous, status: 'loading' }));
    listCounterOrders({ search, status, page }).then(data => {
      if (active) setState({ status: 'ready', data, error: '' });
    }).catch(error => {
      if (active && !onUnauthorized(error)) setState(previous => ({ ...previous, status: 'error', error: orderErrorMessage(error) }));
    });
    return () => { active = false; };
  }, [search, status, page, attempt, onUnauthorized]);

  const orders = state.data?.orders ?? [];
  return (
    <>
      <div className="staff-toolbar">
        <label className="staff-search">
          <span className="admin-sr-only">Tìm theo mã đơn, tên, email hoặc số điện thoại khách</span>
          <Search size={18} aria-hidden="true" />
          <input type="search" placeholder="Tìm theo mã đơn hoặc khách hàng" maxLength={100} value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <label className="staff-filter">
          <span className="admin-sr-only">Lọc theo trạng thái</span>
          <select value={status} onChange={event => { setStatus(event.target.value as StatusFilter); setPage(1); }}>
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PENDING">Chờ thanh toán</option>
            <option value="PAID">Đã thanh toán</option>
            <option value="CANCELLED">Đã hủy</option>
          </select>
        </label>
        <Button className="staff-primary" variant="primary" href={createStaffOrderPath} label="Lập đơn bán gói" icon={<Icon icon={Plus} size="sm" />} />
      </div>
      <section className="staff-panel staff-order-table" aria-label="Danh sách đơn hàng" aria-busy={state.status === 'loading'}>
        <p className="staff-list-count" role="status">{state.status === 'loading' ? 'Đang tải đơn hàng…' : `${state.data?.total ?? 0} đơn hàng`}</p>
        {state.status === 'error' ? (
          <div role="alert">
            <p className="staff-error">{state.error}</p>
            <Button className="staff-secondary" label="Thử lại" onClick={() => setAttempt(value => value + 1)} />
          </div>
        ) : orders.length > 0 ? (
          <table className="admin-table" role="table" aria-label="Đơn hàng">
            <thead role="rowgroup"><tr role="row">
              <th role="columnheader" scope="col">Mã đơn</th>
              <th role="columnheader" scope="col">Khách hàng</th>
              <th role="columnheader" scope="col">Hạng mục</th>
              <th role="columnheader" scope="col">Giá trị</th>
              <th role="columnheader" scope="col">Trạng thái thanh toán</th>
              <th role="columnheader" scope="col">Thao tác</th>
            </tr></thead>
            <tbody role="rowgroup">
              {orders.map(order => (
                <tr key={order.id} role="row">
                  <td role="cell" data-label="Mã đơn"><strong>{order.code}</strong></td>
                  <td role="cell" data-label="Khách hàng"><span>{order.customer.fullName}</span></td>
                  <td role="cell" data-label="Hạng mục"><span>{order.item.name}{order.item.isPackage ? '' : ' (dịch vụ lẻ)'}</span></td>
                  <td role="cell" data-label="Giá trị"><span className="staff-price">{formatPrice(order.totalValue)}</span></td>
                  <td role="cell" data-label="Trạng thái"><OrderStatusBadge status={order.status} /></td>
                  <td role="cell" data-label="Thao tác">
                    <div className="staff-row-actions">
                      <a href={staffOrderPath(order.id)} aria-label={`Xem chi tiết ${order.code}`}>Chi tiết</a>
                      {order.status === 'PENDING' && <a href={staffOrderPath(order.id, 'thanh-toan')} aria-label={`Xác nhận thu tiền ${order.code}`}>Thu tiền</a>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : state.status === 'ready' && <p className="staff-empty">{search || status !== 'ALL' ? 'Không tìm thấy đơn hàng phù hợp.' : 'Chưa có đơn hàng nào.'}</p>}
        {(state.data?.totalPages ?? 0) > 1 && (
          <nav className="staff-actions" aria-label="Phân trang đơn hàng">
            <Button className="staff-secondary" label="Trang trước" isDisabled={page <= 1 || state.status === 'loading'} onClick={() => setPage(value => value - 1)} />
            <span>Trang {state.data?.page} / {state.data?.totalPages}</span>
            <Button className="staff-secondary" label="Trang sau" isDisabled={page >= (state.data?.totalPages ?? 1) || state.status === 'loading'} onClick={() => setPage(value => value + 1)} />
          </nav>
        )}
      </section>
    </>
  );
}
