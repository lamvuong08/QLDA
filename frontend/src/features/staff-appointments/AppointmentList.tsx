import { Button } from '@astryxdesign/core/Button';
import { appointmentStatuses } from '../admin-shifts/appointments';
import { displayDate } from '../booking/model';
import { statusOrder } from './model';
import type { AppointmentFilters, StaffAppointment } from './model';
import { StatusBadge } from './StaffAppointmentParts';

type Props = {
  items: StaffAppointment[]; total: number; filters: AppointmentFilters; from: string; to: string;
  onFilters: (filters: AppointmentFilters) => void; onRange: (from: string, to: string) => void; onOpen: (item: StaffAppointment) => void;
  rangeError?: string;
};

export function AppointmentList({ items, total, filters, from, to, onFilters, onRange, onOpen, rangeError }: Props) {
  const filtered = Boolean(filters.search || filters.date || filters.status !== 'ALL');
  return (
    <section className="sa-list" aria-label="Danh sách lịch hẹn">
      <form className="sa-filters" role="search" onSubmit={event => event.preventDefault()}>
        <label>Tìm khách hàng
          <input type="search" value={filters.search} placeholder="Tên khách hàng" onChange={event => onFilters({ ...filters, search: event.target.value })} />
        </label>
        <label>Từ ngày
          <input type="date" value={from} onChange={event => event.target.value && onRange(event.target.value, to)} />
        </label>
        <label>Đến ngày
          <input type="date" value={to} min={from} onChange={event => event.target.value && onRange(from, event.target.value)} />
        </label>
        <label>Lọc theo ngày
          <input type="date" value={filters.date} min={from} max={to} onChange={event => onFilters({ ...filters, date: event.target.value })} />
        </label>
        <label>Trạng thái
          <select value={filters.status} onChange={event => onFilters({ ...filters, status: event.target.value as AppointmentFilters['status'] })}>
            <option value="ALL">Tất cả</option>
            {statusOrder.map(status => <option key={status} value={status}>{appointmentStatuses[status].label}</option>)}
            <option value="UNKNOWN">Chưa có trạng thái</option>
          </select>
        </label>
        {filtered && <Button variant="secondary" label="Xóa bộ lọc" onClick={() => onFilters({ search: '', status: 'ALL', date: '' })} />}
      </form>
      {rangeError && <p className="sa-state sa-state-error" role="alert">{rangeError}</p>}
      <p className="sa-count" role="status">{items.length} / {total} lịch hẹn</p>
      {items.length === 0
        ? <p className="sa-state">{total === 0 ? 'Bạn chưa có lịch hẹn nào trong khoảng thời gian này.' : 'Không có lịch hẹn phù hợp với bộ lọc.'}</p>
        : <table className="admin-table sa-table">
          <thead><tr><th scope="col">Khách hàng</th><th scope="col">Dịch vụ</th><th scope="col">Ngày</th><th scope="col">Giờ</th><th scope="col">Trạng thái</th><th scope="col"><span className="visually-hidden">Thao tác</span></th></tr></thead>
          <tbody>{items.map(item => (
            <tr key={item.id}>
              <td data-label="Khách hàng">{item.customerName}</td>
              <td data-label="Dịch vụ">{item.serviceName}</td>
              <td data-label="Ngày">{displayDate(item.date, true)}</td>
              <td data-label="Giờ">{item.starts} – {item.ends}</td>
              <td data-label="Trạng thái"><StatusBadge status={item.status} /></td>
              <td data-label="Thao tác"><Button variant="secondary" label="Xem chi tiết" aria-label={`Xem chi tiết lịch hẹn của ${item.customerName}`} onClick={() => onOpen(item)} /></td>
            </tr>))}
          </tbody>
        </table>}
    </section>
  );
}
