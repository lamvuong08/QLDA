import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { appointmentStatuses } from '../admin-shifts/appointments';
import type { AppointmentStatus } from '../admin-shifts/appointments';
import { displayDate } from '../booking/model';
import { WorkspaceDialog } from '../../components/WorkspaceDialog';
import type { RefObject } from 'react';
import { durationMinutes, statusLabel } from './model';
import type { StaffAppointment } from './model';

export function StatusBadge({ status }: { status?: AppointmentStatus }) {
  return status
    ? <Badge variant={appointmentStatuses[status].variant} label={appointmentStatuses[status].label} />
    : <Badge variant="neutral" label="Chưa có trạng thái" />;
}

export function LoadState({ loading, error, onRetry, children }: { loading: boolean; error?: string; onRetry: () => void; children: React.ReactNode }) {
  if (loading) return <p className="sa-state" role="status">Đang tải lịch hẹn…</p>;
  if (error) return <div className="sa-state sa-state-error" role="alert"><p>{error}</p><Button variant="secondary" label="Thử lại" onClick={onRetry} /></div>;
  return <>{children}</>;
}

export function AppointmentDetailDialog({ item, fallbackFocus, onClose }: {
  item: StaffAppointment | null; fallbackFocus: RefObject<HTMLElement | null>; onClose: () => void;
}) {
  return (
    <WorkspaceDialog id="staff-appointment-detail" open={Boolean(item)} title="Chi tiết lịch hẹn" showCloseButton fallbackFocus={fallbackFocus} onClose={onClose}>
      {item && <div className="sa-detail">
        <div className="sa-detail-status"><StatusBadge status={item.status} /></div>
        <dl className="sa-detail-list">
          <div><dt>Khách hàng</dt><dd>{item.customerName}</dd></div>
          <div><dt>Dịch vụ / gói liệu trình</dt><dd>{item.serviceName}</dd></div>
          <div><dt>Ngày hẹn</dt><dd>{displayDate(item.date, true)}</dd></div>
          <div><dt>Giờ hẹn</dt><dd>{item.starts} – {item.ends} ({durationMinutes(item)} phút)</dd></div>
          <div><dt>Ca làm việc</dt><dd>{item.shiftStarts} – {item.shiftEnds}</dd></div>
          <div><dt>Trạng thái</dt><dd>{statusLabel(item.status)}</dd></div>
          <div><dt>Ghi chú đặt lịch</dt><dd>Chưa có dữ liệu từ máy chủ</dd></div>
        </dl>
        <p className="sa-note">Máy chủ hiện chưa cung cấp API cho nhân viên để xem trạng thái, ghi chú hoặc xác nhận, hoàn thành, hủy lịch hẹn, nên các thao tác này chưa được hiển thị.</p>
        <Button variant="secondary" label="Đóng" onClick={onClose} />
      </div>}
    </WorkspaceDialog>
  );
}
