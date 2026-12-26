import { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { CalendarClock, Table2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { shiftErrorMessage } from '../features/admin-shifts/shifts.api';
import type { ListedShift } from '../features/admin-shifts/appointments';
import { AppointmentsCell, AppointmentsDrawer } from '../features/admin-shifts/ShiftAppointments';
import { TimelineGrid } from '../features/admin-shifts/ShiftTimeline';
import { durationText, shiftTotals, timelineRow } from '../features/admin-shifts/timeline';
import { addDays, weekdayLabels, weekStart } from '../features/admin-shifts/shifts';
import type { AccountUser } from '../features/auth/auth.api';
import { displayDate, spaNow } from '../features/booking/model';
import { staffShiftsApi, weekDays } from '../features/staff-shifts/staffShifts.api';
import type { ShiftDay } from '../features/staff-shifts/staffShifts.api';
import { StaffLayout } from '../layouts/StaffLayout';
import { ApiError } from '../services/apiClient';
import '../styles/admin-shifts.css';

type WeekState = { status: 'loading' } | { status: 'ready'; days: ShiftDay[] } | { status: 'error'; message: string };

type OpenAppointments = (shift: ListedShift, appointmentId?: number) => void;

function DayAppointments({ day, onOpen }: { day: ShiftDay; onOpen: OpenAppointments }) {
  if (!day.shifts.length) return <span className="shift-day-off">–</span>;
  // A day can have two shifts; leave out the empty one when the other has customers.
  const busy = day.shifts.filter(shift => !shift.appointments || shift.appointments.length > 0);
  return <div className="shift-appointments">{(busy.length ? busy : day.shifts.slice(0, 1)).map(shift =>
    <AppointmentsCell key={shift.id} shift={shift} onOpen={() => onOpen(shift)} onSelect={id => onOpen(shift, id)} />)}</div>;
}

export default function StaffShiftsPage({ user }: { user: AccountUser }) {
  const { unauthorized, restore } = useAuth();
  const today = spaNow().date;
  const [week, setWeek] = useState(() => weekStart(today));
  const [view, setView] = useState<'list' | 'timeline'>('list');
  /** Empty shows the whole week on the timeline. */
  const [dayFilter, setDayFilter] = useState('');
  // The shift stays set while the drawer slides out.
  const [viewed, setViewed] = useState<ListedShift | null>(null);
  const [selectedId, setSelectedId] = useState<number>();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<WeekState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    staffShiftsApi.list(week, addDays(week, 6)).then(shifts => {
      if (active) setState({ status: 'ready', days: weekDays(week, shifts) });
    }).catch(cause => {
      if (!active) return;
      if (cause instanceof ApiError && cause.status === 401) unauthorized();
      if (cause instanceof ApiError && cause.status === 403) void restore({ background: true });
      setState({ status: 'error', message: shiftErrorMessage(cause) });
    });
    return () => { active = false; };
  }, [week, attempt, restore, unauthorized]);

  const shifts = state.status === 'ready' ? state.days.flatMap(day => day.shifts) : [];
  const totals = shiftTotals(shifts);
  const days = state.status === 'ready' ? state.days.filter(day => !dayFilter || day.date === dayFilter) : [];
  function showWeek(monday: string) { setDayFilter(''); setWeek(monday); }
  function showAppointments(shift: ListedShift, appointmentId?: number) { setViewed(shift); setSelectedId(appointmentId); setDrawerOpen(true); }

  return (
    <StaffLayout title="Lịch làm việc" staffName={user.ho_ten} activeItem="schedules">
      <Text as="p">Ca làm việc do quản trị viên sắp xếp. Nếu cần đổi ca, vui lòng liên hệ quản trị viên.</Text>
      <div className="admin-toolbar">
        <Stack direction="horizontal" className="shift-view-switch" role="group" aria-label="Kiểu xem">
          <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}><Table2 size={16} aria-hidden="true" />Danh sách</button>
          <button type="button" aria-pressed={view === 'timeline'} onClick={() => setView('timeline')}><CalendarClock size={16} aria-hidden="true" />Lịch theo giờ</button>
        </Stack>
        <Stack direction="horizontal" className="shift-week-nav" role="group" aria-label="Chọn tuần">
          <Button className="staff-secondary" label="Tuần trước" onClick={() => showWeek(addDays(week, -7))} />
          <Button className="staff-secondary" label="Tuần này" isDisabled={week === weekStart(today)} onClick={() => showWeek(weekStart(today))} />
          <Button className="staff-secondary" label="Tuần sau" onClick={() => showWeek(addDays(week, 7))} />
        </Stack>
      </div>
      <dl className="shift-totals" aria-label="Tổng quan trong tuần">
        {([['Ca làm trong tuần', totals.shifts], ['Lịch hẹn', totals.appointments ?? 'Chưa tải được'], ['Giờ làm dự kiến', durationText(totals.minutes)]] as const).map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{state.status === 'ready' ? value : '–'}</dd></div>)}
      </dl>
      <section className="admin-card" aria-labelledby="staff-shifts-heading">
        <header className="admin-card-header">
          <Heading level={2} id="staff-shifts-heading" className="admin-card-title">{displayDate(week)} – {displayDate(addDays(week, 6))}</Heading>
          {state.status === 'ready' && !shifts.length && <Text as="p" className="admin-result-count" role="status">Chưa có ca làm</Text>}
          {view === 'timeline' && state.status === 'ready' && <div className="shift-day-tabs" role="group" aria-label="Chọn ngày">
            <button type="button" aria-pressed={!dayFilter} onClick={() => setDayFilter('')}>Cả tuần</button>
            {state.days.map((day, index) => <button key={day.date} type="button" aria-pressed={dayFilter === day.date}
              aria-label={displayDate(day.date, true)} onClick={() => setDayFilter(day.date)}>{weekdayLabels[index]} {day.date.slice(8)}</button>)}
          </div>}
        </header>
        {state.status === 'loading' ? <Text as="p" className="admin-empty" role="status">Đang tải ca làm việc…</Text>
          : state.status === 'error' ? <Stack className="admin-empty" gap={2} align="center">
            <Text as="p" role="alert">{state.message}</Text>
            <Button className="staff-secondary" label="Thử lại" onClick={() => setAttempt(value => value + 1)} />
          </Stack>
          : view === 'timeline' ? <TimelineGrid rows={days.map(day => timelineRow(day.date, `${displayDate(day.date, true).slice(0, -5)}${day.date === today ? ' (hôm nay)' : ''}`, day.shifts))}
            dateOf={row => row.key} heading="Ngày" label="Lịch hẹn của bạn theo giờ" colorShifts={shifts} onOpen={showAppointments}
            emptyText={dayFilter ? 'Bạn không có ca vào ngày này.' : 'Bạn chưa có ca nào trong tuần này.'} />
          : <table className="admin-table shift-table" role="table" aria-labelledby="staff-shifts-heading">
            <thead role="rowgroup"><tr role="row">
              <th role="columnheader" scope="col">Ngày</th><th role="columnheader" scope="col">Giờ làm</th><th role="columnheader" scope="col">Lịch hẹn</th>
            </tr></thead>
            <tbody role="rowgroup">
              {state.days.map(day => <tr key={day.date} role="row" aria-current={day.date === today ? 'date' : undefined}>
                <td role="cell" data-label="Ngày"><span className="shift-day">{displayDate(day.date, true)}{day.date === today && <Badge variant="success" label="Hôm nay" />}</span></td>
                <td role="cell" data-label="Giờ làm">{day.shifts.length
                  ? <span>{day.shifts.map(shift => `${shift.starts} – ${shift.ends}`).join(', ')}</span>
                  : <span className="shift-day-off">Không có ca</span>}</td>
                <td role="cell" data-label="Lịch hẹn"><DayAppointments day={day} onOpen={showAppointments} /></td>
              </tr>)}
            </tbody>
          </table>}
      </section>
      <AppointmentsDrawer shift={viewed} selectedId={selectedId} isOpen={drawerOpen} onShowAll={() => setSelectedId(undefined)} onClose={() => setDrawerOpen(false)} />
    </StaffLayout>
  );
}
