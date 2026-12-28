import { useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { CalendarDays, List } from 'lucide-react';
import { addDays, weekStart } from '../features/admin-shifts/shifts';
import type { AccountUser } from '../features/auth/auth.api';
import { spaNow } from '../features/booking/model';
import { AppointmentCalendar } from '../features/staff-appointments/AppointmentCalendar';
import { AppointmentList } from '../features/staff-appointments/AppointmentList';
import { filterAppointments } from '../features/staff-appointments/model';
import type { AppointmentFilters, StaffAppointment } from '../features/staff-appointments/model';
import { AppointmentDetailDialog, LoadState } from '../features/staff-appointments/StaffAppointmentParts';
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
  const [filters, setFilters] = useState<AppointmentFilters>({ search: '', status: 'ALL', date: '' });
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
    if (filters.date && (filters.date < nextFrom || filters.date > nextTo)) setFilters({ ...filters, date: '' });
  }

  const items = state.status === 'ready' ? state.items : [];
  return (
    <StaffLayout title="Lịch hẹn" staffName={user.ho_ten} activeItem="appointments">
      <div className="sa-page">
        <div className="sa-views" role="group" aria-label="Kiểu hiển thị">
          <Button variant={view === 'calendar' ? 'primary' : 'secondary'} label="Lịch" icon={<CalendarDays size={16} aria-hidden="true" />} aria-pressed={view === 'calendar'} onClick={() => setView('calendar')} />
          <Button variant={view === 'list' ? 'primary' : 'secondary'} label="Danh sách" icon={<List size={16} aria-hidden="true" />} aria-pressed={view === 'list'} onClick={() => setView('list')} />
        </div>
        {state.status === 'ready' && state.incomplete && <p className="sa-state sa-state-error" role="alert">Một số ca chưa tải được lịch hẹn nên danh sách có thể chưa đầy đủ.</p>}
        <LoadState loading={state.status === 'loading'} error={state.status === 'error' ? state.message : undefined} onRetry={reload}>
          {view === 'calendar'
            ? <AppointmentCalendar items={items} mode={mode} date={date} today={today} onMode={setMode} onDate={setDate} onOpen={setSelected} />
            : <AppointmentList items={filterAppointments(items, filters)} total={items.length} filters={filters} from={range.from} to={range.to}
              onFilters={setFilters} onRange={changeRange} onOpen={setSelected} rangeError={rangeError} />}
        </LoadState>
        <AppointmentDetailDialog item={selected} fallbackFocus={fallback} onClose={() => setSelected(null)} />
      </div>
    </StaffLayout>
  );
}
