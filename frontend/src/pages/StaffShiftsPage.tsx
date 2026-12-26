import { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useAuth } from '../context/AuthContext';
import { shiftErrorMessage } from '../features/admin-shifts/shifts.api';
import { addDays, weekStart } from '../features/admin-shifts/shifts';
import type { AccountUser } from '../features/auth/auth.api';
import { displayDate, spaNow } from '../features/booking/model';
import { staffShiftsApi, weekDays } from '../features/staff-shifts/staffShifts.api';
import type { ShiftDay } from '../features/staff-shifts/staffShifts.api';
import { StaffLayout } from '../layouts/StaffLayout';
import { ApiError } from '../services/apiClient';
import '../styles/admin-shifts.css';

type WeekState = { status: 'loading' } | { status: 'ready'; days: ShiftDay[] } | { status: 'error'; message: string };

export default function StaffShiftsPage({ user }: { user: AccountUser }) {
  const { unauthorized, restore } = useAuth();
  const today = spaNow().date;
  const [week, setWeek] = useState(() => weekStart(today));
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

  const total = state.status === 'ready' ? state.days.reduce((sum, day) => sum + day.shifts.length, 0) : 0;

  return (
    <StaffLayout title="Lịch làm việc" staffName={user.ho_ten} activeItem="schedules">
      <Text as="p">Ca làm việc do quản trị viên sắp xếp. Nếu cần đổi ca, vui lòng liên hệ quản trị viên.</Text>
      <Stack direction="horizontal" className="shift-week-nav" role="group" aria-label="Chọn tuần">
        <Button className="staff-secondary" label="Tuần trước" onClick={() => setWeek(addDays(week, -7))} />
        <Button className="staff-secondary" label="Tuần này" isDisabled={week === weekStart(today)} onClick={() => setWeek(weekStart(today))} />
        <Button className="staff-secondary" label="Tuần sau" onClick={() => setWeek(addDays(week, 7))} />
      </Stack>
      <section className="admin-card" aria-labelledby="staff-shifts-heading">
        <header className="admin-card-header">
          <Heading level={2} id="staff-shifts-heading" className="admin-card-title">{displayDate(week)} – {displayDate(addDays(week, 6))}</Heading>
          {state.status === 'ready' && <Text as="p" className="admin-result-count" role="status">{total ? `${total} ca làm` : 'Chưa có ca làm'}</Text>}
        </header>
        {state.status === 'loading' ? <Text as="p" className="admin-empty" role="status">Đang tải ca làm việc…</Text>
          : state.status === 'error' ? <Stack className="admin-empty" gap={2} align="center">
            <Text as="p" role="alert">{state.message}</Text>
            <Button className="staff-secondary" label="Thử lại" onClick={() => setAttempt(value => value + 1)} />
          </Stack>
          : <table className="admin-table" role="table" aria-labelledby="staff-shifts-heading">
            <thead role="rowgroup"><tr role="row">
              <th role="columnheader" scope="col">Ngày</th><th role="columnheader" scope="col">Giờ làm</th>
            </tr></thead>
            <tbody role="rowgroup">
              {state.days.map(day => <tr key={day.date} role="row" aria-current={day.date === today ? 'date' : undefined}>
                <td role="cell" data-label="Ngày"><span className="shift-day">{displayDate(day.date, true)}{day.date === today && <Badge variant="success" label="Hôm nay" />}</span></td>
                <td role="cell" data-label="Giờ làm">{day.shifts.length
                  ? <span>{day.shifts.map(shift => `${shift.starts} – ${shift.ends}`).join(', ')}</span>
                  : <span className="shift-day-off">Không có ca</span>}</td>
              </tr>)}
            </tbody>
          </table>}
      </section>
    </StaffLayout>
  );
}
