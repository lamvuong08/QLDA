import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { TriangleAlert, X } from 'lucide-react';
import { displayDate } from '../booking/model';
import { appointmentStatuses, appointmentWarnings, sortAppointments } from './appointments';
import type { ListedShift } from './appointments';

const previewCount = 3;
const unavailable = 'Chưa tải được lịch hẹn';

/** The table cell: total, the first few times, and a way to open the full list. With `onSelect`, each time also opens its own details. */
export function AppointmentsCell({ shift, onOpen, onSelect }: { shift: ListedShift; onOpen: () => void; onSelect?: (appointmentId: number) => void }) {
  if (!shift.appointments) return <span className="shift-warning">{unavailable}</span>;
  if (!shift.appointments.length) return <span className="shift-day-off">Chưa có lịch hẹn</span>;
  const items = sortAppointments(shift.appointments);
  const { overlapping, outside } = appointmentWarnings(shift, items);
  const owner = `của ${shift.staffName} ngày ${displayDate(shift.date)}`;
  return <div className="shift-appointments">
    <button type="button" className="shift-link" aria-haspopup="dialog" aria-label={`${items.length} lịch hẹn ${owner}, xem chi tiết`} onClick={onOpen}>{items.length} lịch hẹn</button>
    <ul>{items.slice(0, previewCount).map(item => <li key={item.id}>{onSelect
      ? <button type="button" className="shift-appointment" aria-haspopup="dialog" onClick={() => onSelect(item.id)}>
        <strong>{item.starts} – {item.ends}</strong> {item.customerName}<span className="shift-day-off"> · {item.serviceName}</span>
      </button>
      : <><strong>{item.starts} – {item.ends}</strong> {item.customerName}</>}</li>)}</ul>
    {overlapping.size > 0 && <span className="shift-warning"><TriangleAlert size={14} aria-hidden="true" />Có lịch trùng giờ</span>}
    {outside.size > 0 && <span className="shift-warning"><TriangleAlert size={14} aria-hidden="true" />Có lịch ngoài giờ làm</span>}
    {items.length > previewCount && <button type="button" className="shift-link" aria-haspopup="dialog" aria-label={`Xem tất cả ${items.length} lịch hẹn ${owner}`} onClick={onOpen}>Xem tất cả</button>}
  </div>;
}

/** Every appointment of the shift, or only `selectedId` when one was picked on the timeline. */
export function AppointmentsDrawer({ shift, selectedId, isOpen, onShowAll, onClose }: {
  shift: ListedShift | null; selectedId?: number; isOpen: boolean; onShowAll: () => void; onClose: () => void;
}) {
  const items = sortAppointments(shift?.appointments ?? []);
  const selected = items.filter(item => item.id === selectedId);
  const shown = selected.length ? selected : items;
  const { overlapping, outside } = appointmentWarnings(shift ?? { starts: '', ends: '' }, items);
  return <Drawer isOpen={isOpen && shift !== null} onOpenChange={open => { if (!open) onClose(); }} width={448}
    label={shift ? `Lịch hẹn của ${shift.staffName} ngày ${displayDate(shift.date)}` : 'Lịch hẹn'} className="admin-dialog shift-drawer">
    {shift && <div className="shift-drawer-content">
      <header>
        <Heading level={2} className="admin-card-title">{selected.length ? 'Chi tiết lịch hẹn' : shift.staffName}</Heading>
        <Button label="Đóng" icon={<Icon icon={X} size="sm" />} variant="ghost" isIconOnly onClick={onClose} />
      </header>
      <dl className="admin-account-summary shift-drawer-summary">
        {selected.length > 0 && <div><dt>Nhân viên</dt><dd>{shift.staffName}</dd></div>}
        <div><dt>Ngày làm việc</dt><dd>{displayDate(shift.date, true)}</dd></div>
        <div><dt>Giờ làm việc</dt><dd>{shift.starts} – {shift.ends}</dd></div>
        <div><dt>Tổng lịch hẹn</dt><dd>{shift.appointments ? items.length : unavailable}</dd></div>
      </dl>
      {!selected.length && overlapping.size > 0 && <Text as="p" className="shift-alert" role="alert">Có {overlapping.size} lịch hẹn trùng giờ nhau. Một nhân viên không thể phục vụ cùng lúc.</Text>}
      {!selected.length && outside.size > 0 && <Text as="p" className="shift-alert" role="alert">Có {outside.size} lịch hẹn nằm ngoài giờ làm việc.</Text>}
      {items.length > 0 ? <>
        {shown.some(item => !item.status) && <Text as="p" className="admin-form-hint">Hệ thống chưa cung cấp trạng thái lịch hẹn cho trang này.</Text>}
        <ol className="shift-drawer-list">
          {shown.map(item => {
            const status = item.status && appointmentStatuses[item.status];
            const warned = overlapping.has(item.id) || outside.has(item.id);
            return <li key={item.id} data-status={item.status} data-warning={warned || undefined}>
              <div><strong>{item.starts} – {item.ends}</strong>{status && <Badge variant={status.variant} label={status.label} />}</div>
              <span>{item.customerName}</span>
              <span className="shift-day-off">{item.serviceName}</span>
              {overlapping.has(item.id) && <span className="shift-warning"><TriangleAlert size={14} aria-hidden="true" />Trùng giờ với lịch khác</span>}
              {outside.has(item.id) && <span className="shift-warning"><TriangleAlert size={14} aria-hidden="true" />Ngoài giờ làm việc</span>}
            </li>;
          })}
        </ol>
        {selected.length > 0 && items.length > 1 && <Button className="admin-secondary-button" label={`Xem tất cả ${items.length} lịch hẹn trong ca`} onClick={onShowAll} />}
      </> : <Text as="p" className="admin-form-hint">{shift.appointments ? 'Chưa có lịch hẹn' : unavailable}</Text>}
    </div>}
  </Drawer>;
}
