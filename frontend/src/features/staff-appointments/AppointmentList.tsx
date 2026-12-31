import { CalendarDays, RotateCcw, Search, X } from 'lucide-react';
import { appointmentStatuses } from '../admin-shifts/appointments';
import { addDays, weekStart } from '../admin-shifts/shifts';
import { displayDate } from '../booking/model';
import { durationMinutes, noFilters, shiftHoursLabel, statusOrder } from './model';
import type { AppointmentFilters, StaffAppointment } from './model';
import { DateField, InlineNotice, StatusBadge } from './StaffAppointmentParts';

type Props = {
  items: StaffAppointment[];
  total: number;
  filters: AppointmentFilters;
  from: string;
  to: string;
  today: string;
  showStaff?: boolean;
  extraFiltered?: boolean;
  onFilters: (filters: AppointmentFilters) => void;
  onClearAllFilters?: () => void;
  onRange: (from: string, to: string) => void;
  onPreset: (preset: 'today' | 'week') => void;
  onOpen: (item: StaffAppointment) => void;
  rangeError?: string;
};

export function AppointmentList({
  items,
  total,
  filters,
  from,
  to,
  today,
  showStaff = false,
  extraFiltered = false,
  onFilters,
  onClearAllFilters,
  onRange,
  onPreset,
  onOpen,
  rangeError,
}: Props) {
  const filtered = Boolean(filters.search.trim() || filters.status !== 'ALL' || extraFiltered);
  const clearFilters = onClearAllFilters ?? (() => onFilters(noFilters));
  const isTodayRange = from === today && to === today;
  const monday = weekStart(today);
  const isWeekRange = from === monday && to === addDays(monday, 6);
  const noMatchesAtAll = total === 0 && !extraFiltered;

  return (
    <section className="sa-list" aria-label="Danh sách lịch hẹn">
      <form className="sa-card sa-filter-panel" role="search" onSubmit={event => event.preventDefault()}>
        <label className="sa-field sa-field-search">
          <span className="sa-field-label">Tìm khách hàng</span>
          <span className="sa-input-wrap">
            <Search size={15} className="sa-input-icon" aria-hidden="true" />
            <input type="search" value={filters.search} placeholder="Nhập tên khách hàng..."
              onChange={event => onFilters({ ...filters, search: event.target.value })} />
            {filters.search && (
              <button type="button" className="sa-clear-btn" aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => onFilters({ ...filters, search: '' })}>
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </span>
        </label>

        <DateField label="Từ ngày" value={from} max={to} onChange={value => onRange(value, to)} />
        <DateField label="Đến ngày" value={to} min={from} onChange={value => onRange(from, value)} />

        <label className="sa-field sa-field-status">
          <span className="sa-field-label">Trạng thái</span>
          <select className="sa-select" value={filters.status}
            onChange={event => onFilters({ ...filters, status: event.target.value as AppointmentFilters['status'] })}>
            <option value="ALL">Tất cả trạng thái</option>
            {statusOrder.map(status => <option key={status} value={status}>{appointmentStatuses[status].label}</option>)}
          </select>
        </label>

        <div className="sa-filter-actions" role="group" aria-label="Khoảng thời gian nhanh">
          <button type="button" className="sa-btn" data-active={isTodayRange || undefined} onClick={() => onPreset('today')}>
            Hôm nay
          </button>
          <button type="button" className="sa-btn" data-active={isWeekRange || undefined} onClick={() => onPreset('week')}>
            Tuần này
          </button>
          {filtered && (
            <button type="button" className="sa-btn sa-btn-ghost" onClick={clearFilters}>
              <RotateCcw size={14} aria-hidden="true" /><span>Xóa lọc</span>
            </button>
          )}
        </div>
      </form>

      {rangeError && <InlineNotice tone="warning" title="Khoảng ngày chưa hợp lệ" description={rangeError} role="alert" />}

      <div className="sa-card sa-table-card">
        <div className="sa-table-header">
          <strong className="sa-table-title">Danh sách lịch hẹn</strong>
          <p className="sa-count" role="status">
            Hiển thị <strong>{items.length}</strong> / {total} lịch hẹn · {displayDate(from)} – {displayDate(to)}
          </p>
        </div>

        {items.length === 0 ? (
          <div className="sa-empty-box" role="status">
            <span className="sa-state-icon" aria-hidden="true"><CalendarDays size={20} /></span>
            <strong className="sa-state-title">{noMatchesAtAll ? 'Chưa có lịch hẹn trong khoảng ngày này' : 'Không tìm thấy lịch hẹn phù hợp'}</strong>
            <p className="sa-state-desc">
              {noMatchesAtAll
                ? showStaff
                  ? 'Chọn khoảng thời gian khác hoặc bấm Tuần này để kiểm tra lịch hẹn trong hệ thống.'
                  : 'Chọn khoảng thời gian khác hoặc bấm Tuần này để kiểm tra lịch hẹn được phân công.'
                : showStaff
                  ? 'Hãy thử đổi nhân viên, trạng thái, từ khóa tên khách hàng hoặc xóa bộ lọc hiện tại.'
                  : 'Hãy thử đổi từ khóa tên khách hàng hoặc xóa bộ lọc hiện tại.'}
            </p>
            {filtered && (
              <button type="button" className="sa-btn" onClick={clearFilters}>
                Xóa bộ lọc
              </button>
            )}
          </div>
        ) : (
          <div className="sa-table-wrap">
            <table className="admin-table sa-table">
              <thead>
                <tr>
                  <th scope="col">Khách hàng</th>
                  <th scope="col">Dịch vụ / Gói</th>
                  {showStaff && <th scope="col">Nhân viên</th>}
                  <th scope="col">Ngày hẹn</th>
                  <th scope="col">Khung giờ</th>
                  <th scope="col">Ca làm</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col" className="sa-col-action">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id}>
                    <td data-label="Khách hàng">
                      <strong className="sa-customer-cell">{item.customerName}</strong>
                      <small className="sa-code-cell">{item.code}</small>
                    </td>
                    <td data-label="Dịch vụ / Gói">{item.serviceName}</td>
                    {showStaff && (
                      <td data-label="Nhân viên">
                        <span className="sa-staff-cell">{item.staffName}</span>
                      </td>
                    )}
                    <td data-label="Ngày hẹn">
                      <span className="sa-date-cell">
                        {displayDate(item.date, true)}
                        {item.date === today && <em className="sa-today-pill">Hôm nay</em>}
                      </span>
                    </td>
                    <td data-label="Khung giờ">
                      <span className="sa-time-cell">{item.starts} – {item.ends}</span>
                      <small className="sa-duration-cell">{durationMinutes(item)} phút</small>
                    </td>
                    <td data-label="Ca làm"><span className="sa-shift-cell">{shiftHoursLabel(item)}</span></td>
                    <td data-label="Trạng thái"><StatusBadge status={item.status} /></td>
                    <td data-label="Thao tác" className="sa-col-action">
                      <button type="button" className="sa-btn sa-btn-sm sa-btn-detail"
                        aria-label={`Xem chi tiết lịch hẹn của ${item.customerName}`}
                        onClick={() => onOpen(item)}>
                        Xem chi tiết
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
