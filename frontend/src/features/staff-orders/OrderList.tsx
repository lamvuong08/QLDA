import { useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Plus, Search } from 'lucide-react';
import { formatPrice } from '../catalog/format';
import { filterOrders, orderStatusLabels } from './orders';
import type { CounterCustomer, CounterOrder } from './orders';
import { createStaffOrderPath, staffOrderPath } from './routes';

const badgeVariants = { PENDING: 'warning', PAID: 'success', CANCELLED: 'error' } as const;
type StatusFilter = 'ALL' | CounterOrder['status'];

export function OrderStatusBadge({ status }: { status: CounterOrder['status'] }) {
  return <Badge variant={badgeVariants[status]} label={orderStatusLabels[status]} />;
}

export function OrderList({ orders, customers }: { orders: CounterOrder[]; customers: readonly CounterCustomer[] }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const results = filterOrders(orders, customers, query, status);

  return (
    <>
      <div className="staff-toolbar">
        <label className="staff-search">
          <span className="admin-sr-only">Tìm theo mã đơn hoặc tên khách hàng</span>
          <Search size={18} aria-hidden="true" />
          <input type="search" placeholder="Tìm theo mã đơn hoặc tên khách hàng" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <label className="staff-filter">
          <span className="admin-sr-only">Lọc theo trạng thái</span>
          <select value={status} onChange={event => setStatus(event.target.value as StatusFilter)}>
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PENDING">Chờ thanh toán</option>
            <option value="PAID">Đã thanh toán</option>
            <option value="CANCELLED">Đã hủy</option>
          </select>
        </label>
        <Button className="staff-primary" variant="primary" href={createStaffOrderPath} label="Lập đơn bán gói" icon={<Icon icon={Plus} size="sm" />} />
      </div>
      <section className="staff-panel staff-order-table" aria-label="Danh sách đơn hàng">
        <p className="staff-list-count" role="status">{results.length} đơn hàng</p>
        {results.length > 0 ? (
          <table className="admin-table" role="table" aria-label="Đơn bán gói">
            <thead role="rowgroup"><tr role="row">
              <th role="columnheader" scope="col">Mã đơn</th>
              <th role="columnheader" scope="col">Khách hàng</th>
              <th role="columnheader" scope="col">Gói liệu trình</th>
              <th role="columnheader" scope="col">Giá trị</th>
              <th role="columnheader" scope="col">Trạng thái thanh toán</th>
              <th role="columnheader" scope="col">Thao tác</th>
            </tr></thead>
            <tbody role="rowgroup">
              {results.map(order => (
                <tr key={order.id} role="row">
                  <td role="cell" data-label="Mã đơn"><strong>{order.id}</strong></td>
                  <td role="cell" data-label="Khách hàng"><span>{customers.find(item => item.id === order.customerId)?.fullName ?? '—'}</span></td>
                  <td role="cell" data-label="Gói liệu trình"><span>{order.package.name}</span></td>
                  <td role="cell" data-label="Giá trị"><span className="staff-price">{formatPrice(order.package.priceValue)}</span></td>
                  <td role="cell" data-label="Trạng thái"><OrderStatusBadge status={order.status} /></td>
                  <td role="cell" data-label="Thao tác">
                    <div className="staff-row-actions">
                      <a href={staffOrderPath(order.id)} aria-label={`Xem chi tiết ${order.id}`}>Chi tiết</a>
                      {order.status === 'PENDING' && <a href={staffOrderPath(order.id, 'thanh-toan')} aria-label={`Xác nhận thu tiền ${order.id}`}>Thu tiền</a>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="staff-empty">{orders.length ? 'Không tìm thấy đơn hàng phù hợp.' : 'Chưa có đơn bán gói nào.'}</p>}
      </section>
    </>
  );
}
