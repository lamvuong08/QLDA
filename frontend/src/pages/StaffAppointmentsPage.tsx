import { useRef, useState } from 'react';
import { Text } from '@astryxdesign/core/Text';
import { CalendarDays, List } from 'lucide-react';
import { addDays, weekStart } from '../features/admin-shifts/shifts';
import type { AccountUser } from '../features/auth/auth.api';
import { spaNow } from '../features/booking/model';
import { AppointmentCalendar } from '../features/staff-appointments/AppointmentCalendar';
import { AppointmentList } from '../features/staff-appointments/AppointmentList';
import { filterAppointments, hasStatuses, noFilters } from '../features/staff-appointments/model';
import type { AppointmentFilters, StaffAppointment } from '../features/staff-appointments/model';
import { AppointmentDetailDialog, InlineNotice, LoadState } from '../features/staff-appointments/StaffAppointmentParts';
import { useStaffAppointments } from '../features/staff-appointments/useStaffAppointments';
import { StaffLayout } from '../layouts/StaffLayout';
import '../styles/staff-appointments.css';

const maxSpanDays = 30; // the API accepts at most 31 days
const spanDays = (from: string, to: string) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;

export default function StaffAppointmentsPage({ user }: { user: AccountUser }) {
  const today = spaNow().date;
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [mode, setMode] = useState<'day' | 'week'>('day');
  const [date, setDate] = useState(today);
  const [range, setRange] = useState(() => ({ from: weekStart(today), to: addDays(weekStart(today), 13) }));
  const [rangeError, setRangeError] = useState('');
  const [filters, setFilters] = useState<AppointmentFilters>(noFilters);
  const [selected, setSelected] = useState<StaffAppointment | null>(null);
  const fallback = useRef<HTMLElement | null>(null);

  const from = view === 'calendar' ? weekStart(date) : range.from;
  const to = view === 'calendar' ? addDays(weekStart(date), 6) : range.to;
  const { state, reload } = useStaffAppointments(from, to);

  function changeRange(nextFrom: string, nextTo: string) {
    if (nextTo < nextFrom) { setRangeError('Ngày kết thúc phải từ ngày bắt đầu trở đi.'); return; }
    if (spanDays(nextFrom, nextTo) > maxSpanDays) { setRangeError('Chỉ xem được tối đa 31 ngày mỗi lần.'); return; }
    setRangeError('');
    setRange({ from: nextFrom, to: nextTo });
  }
  function preset(kind: 'today' | 'week') {
    if (kind === 'today') changeRange(today, today);
    else changeRange(weekStart(today), addDays(weekStart(today), 6));
  }

  const items = state.status === 'ready' ? state.items : [];
  const showStatus = hasStatuses(items);
  return (
    <StaffLayout title="Lịch hẹn" staffName={user.ho_ten} activeItem="appointments">
      <div className="sa-page">
        <Text as="p" className="sa-subtitle">
          Theo dõi lịch hẹn khách hàng theo khung giờ và danh sách trong ca làm việc được phân công.
        </Text>

        <div className="sa-topbar">
          <div className="sa-segmented" role="group" aria-label="Kiểu hiển thị">
            <button type="button" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>
              <CalendarDays size={16} aria-hidden="true" /><span>Lịch</span>
            </button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>
              <List size={16} aria-hidden="true" /><span>Danh sách</span>
            </button>
          </div>

          {state.status === 'ready' && items.length > 0 && !showStatus && (
            <InlineNotice tone="info" title="Chưa có trạng thái lịch hẹn"
              description="Máy chủ chưa trả trạng thái lịch hẹn cho nhân viên nên chưa hiển thị trạng thái." />
          )}
        </div>

        {state.status === 'ready' && state.incomplete && (
          <InlineNotice tone="warning" title="Danh sách có thể chưa đầy đủ"
            description="Một số ca làm việc chưa tải được dữ liệu lịch hẹn." role="alert" />
        )}

        <LoadState loading={state.status === 'loading'} error={state.status === 'error' ? state.message : undefined} onRetry={reload}>
          {view === 'calendar'
            ? <AppointmentCalendar items={items} mode={mode} date={date} today={today} onMode={setMode} onDate={setDate} onOpen={setSelected} />
            : <AppointmentList items={filterAppointments(items, filters)} total={items.length} filters={filters} from={range.from} to={range.to} today={today} showStatus={showStatus}
              onFilters={setFilters} onRange={changeRange} onPreset={preset} onOpen={setSelected} rangeError={rangeError} />}
        </LoadState>
        <AppointmentDetailDialog item={selected} staffName={user.ho_ten} fallbackFocus={fallback} onClose={() => setSelected(null)} />
      </div>
    </StaffLayout>
  );
}
