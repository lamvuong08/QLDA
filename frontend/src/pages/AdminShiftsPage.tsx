import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { CalendarClock, Pencil, Plus, Power, PowerOff, Table2 } from 'lucide-react';
import { FeatureNotice } from '../components/FeatureNotice';
import { WorkspaceDialog } from '../components/WorkspaceDialog';
import { useAuth } from '../context/AuthContext';
import { CreateShiftsForm, EditShiftForm } from '../features/admin-shifts/ShiftForms';
import type { ListedShift } from '../features/admin-shifts/appointments';
import { AppointmentsCell, AppointmentsDrawer } from '../features/admin-shifts/ShiftAppointments';
import { ShiftTimeline } from '../features/admin-shifts/ShiftTimeline';
import { LeaveForm } from '../features/admin-shifts/LeaveForm';
import { shiftErrorMessage, shiftsApi } from '../features/admin-shifts/shifts.api';
import type { ShiftWeek } from '../features/admin-shifts/shifts.api';
import { addDays, weekStart } from '../features/admin-shifts/shifts';
import type { Shift } from '../features/admin-shifts/shifts';
import { displayDate, isDate, spaNow } from '../features/booking/model';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AdminLayout } from '../layouts/AdminLayout';
import { ApiError } from '../services/apiClient';
import '../styles/admin-shifts.css';

type ListState = { status: 'loading' } | { status: 'ready'; data: ShiftWeek } | { status: 'error'; message: string };
type ShiftDialog = { kind: 'create' } | { kind: 'edit' | 'status'; shift: Shift };

export default function AdminShiftsPage() {
  const notice = useFeatureNotice();
  const { unauthorized, restore } = useAuth();
  const today = spaNow().date;
  const [view, setView] = useState<'table' | 'timeline'>('table');
  // The table shows the week around this day; the timeline shows the day itself.
  const [day, setDay] = useState(today);
  const week = weekStart(day);
  const [staffId, setStaffId] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const [dialog, setDialog] = useState<ShiftDialog | null>(null);
  // The shift stays set while the drawer slides out.
  const [viewed, setViewed] = useState<ListedShift | null>(null);
  const [selectedId, setSelectedId] = useState<number>();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [writeError, setWriteError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const mounted = useRef(false);
  const filterRef = useRef<HTMLSelectElement>(null);
  const [staff, setStaff] = useState<ShiftWeek['staff']>([]);
  const lastDay = addDays(week, 6);

  const reportError = useCallback((cause: unknown) => {
    if (cause instanceof ApiError && cause.status === 401) unauthorized();
    if (cause instanceof ApiError && cause.status === 403 && !cause.code.startsWith('CSRF_')) void restore({ background: true });
    return shiftErrorMessage(cause);
  }, [restore, unauthorized]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setList({ status: 'loading' });
    shiftsApi.list(week, addDays(week, 6), staffId || undefined).then(data => {
      if (!active) return;
      setStaff(data.staff);
      setList({ status: 'ready', data });
    }).catch(cause => {
      if (active) setList({ status: 'error', message: reportError(cause) });
    });
    return () => { active = false; };
  }, [week, staffId, attempt, reportError]);

  // Switching to the timeline then opens today, or the Monday of another week.
  function showWeek(monday: string) { setDay(monday === weekStart(today) ? today : monday); }
  function showAppointments(shift: ListedShift, appointmentId?: number) { setViewed(shift); setSelectedId(appointmentId); setDrawerOpen(true); }
  function open(next: ShiftDialog) { setFeedback(''); setWriteError(''); setDialog(next); }
  function close() { if (!saving.current) setDialog(null); }

  async function save(write: () => Promise<string>) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setWriteError('');
    try {
      const message = await write();
      if (!mounted.current) return;
      setDialog(null);
      setFeedback(message);
      setAttempt(value => value + 1);
    } catch (cause) {
      if (mounted.current) setWriteError(reportError(cause));
    } finally {
      saving.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const selected = dialog && dialog.kind !== 'create' ? dialog.shift : undefined;
  const form = { busy, serverError: writeError, onCancel: close };

  return <>
    <AdminLayout activeItem="schedules" title="Lịch làm việc"
      description="Khách chỉ đặt được lịch trong giờ có nhân viên đang có ca." onUnavailable={notice.showUpcoming}>
      <div className="admin-toolbar">
        <Stack direction="horizontal" className="shift-view-switch" role="group" aria-label="Kiểu xem">
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}><Table2 size={16} aria-hidden="true" />Bảng</button>
          <button type="button" aria-pressed={view === 'timeline'} onClick={() => setView('timeline')}><CalendarClock size={16} aria-hidden="true" />Timeline</button>
        </Stack>
        {view === 'table' ? <Stack direction="horizontal" className="shift-week-nav" role="group" aria-label="Chọn tuần">
          <Button className="admin-secondary-button" label="Tuần trước" onClick={() => showWeek(addDays(week, -7))} />
          <Button className="admin-secondary-button" label="Tuần này" isDisabled={week === weekStart(today)} onClick={() => setDay(today)} />
          <Button className="admin-secondary-button" label="Tuần sau" onClick={() => showWeek(addDays(week, 7))} />
        </Stack> : <Stack direction="horizontal" className="shift-week-nav" role="group" aria-label="Chọn ngày">
          <Button className="admin-secondary-button" label="Hôm trước" onClick={() => setDay(addDays(day, -1))} />
          <Button className="admin-secondary-button" label="Hôm nay" isDisabled={day === today} onClick={() => setDay(today)} />
          <Button className="admin-secondary-button" label="Hôm sau" onClick={() => setDay(addDays(day, 1))} />
          <input className="shift-day-input" type="date" aria-label="Xem ngày" value={day} onChange={event => { if (isDate(event.target.value)) setDay(event.target.value); }} />
        </Stack>}
        <label className="admin-toolbar-filter">
          <span className="admin-sr-only">Lọc theo nhân viên</span>
          <select ref={filterRef} value={staffId} aria-label="Lọc theo nhân viên" onChange={event => setStaffId(Number(event.target.value))}>
            <option value={0}>Tất cả nhân viên</option>
            {staff.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <Button className="spa-button admin-create-button" label="Tạo ca" icon={<Icon icon={Plus} size="sm" />} variant="primary"
          isDisabled={list.status !== 'ready'} onClick={() => open({ kind: 'create' })} />
      </div>

      <Text as="p" className={feedback ? 'admin-feedback' : 'admin-sr-only'} role="status">{feedback}</Text>

      <section className="admin-card" aria-labelledby="shifts-heading">
        <header className="admin-card-header">
          <Heading level={2} id="shifts-heading" className="admin-card-title">{view === 'table' ? `${displayDate(week)} – ${displayDate(lastDay)}` : displayDate(day, true)}</Heading>
          {list.status === 'ready' && <Text as="p" className="admin-result-count" role="status">{list.data.shifts.filter(shift => shift.active && (view === 'table' || shift.date === day)).length} ca đang mở</Text>}
        </header>
        {list.status === 'loading' ? <Text as="p" className="admin-empty" role="status">Đang tải ca làm việc…</Text>
          : list.status === 'error' ? <Stack className="admin-empty" gap={2} align="center">
            <Text as="p" role="alert">{list.message}</Text>
            <Button className="admin-secondary-button" label="Thử lại" onClick={() => setAttempt(value => value + 1)} />
          </Stack>
          : view === 'timeline' ? <ShiftTimeline shifts={list.data.shifts} staff={staffId ? staff.filter(item => item.id === staffId) : staff} date={day} onOpen={showAppointments} />
          : !list.data.shifts.length ? <Text as="p" className="admin-empty">Tuần này chưa có ca nào nên khách chưa thể đặt lịch. Bấm “Tạo ca” để thêm.</Text>
          : <table className="admin-table shift-table" role="table" aria-labelledby="shifts-heading">
            <thead role="rowgroup"><tr role="row">
              {['Ngày', 'Nhân viên', 'Giờ làm', 'Lịch hẹn', 'Trạng thái', 'Thao tác'].map(label => <th key={label} role="columnheader" scope="col">{label}</th>)}
            </tr></thead>
            <tbody role="rowgroup">
              {list.data.shifts.map(shift => {
                const name = `ca của ${shift.staffName} ngày ${displayDate(shift.date)}`;
                return <tr key={shift.id} role="row">
                  <td role="cell" data-label="Ngày"><span>{displayDate(shift.date, true)}</span></td>
                  <td role="cell" data-label="Nhân viên"><span>{shift.staffName}</span></td>
                  <td role="cell" data-label="Giờ làm"><span>{shift.starts} – {shift.ends}</span></td>
                  <td role="cell" data-label="Lịch hẹn"><AppointmentsCell shift={shift} onOpen={() => showAppointments(shift)} /></td>
                  <td role="cell" data-label="Trạng thái"><Badge variant={shift.active ? 'success' : 'neutral'} label={shift.active ? 'Đang mở' : 'Đã tắt'} /></td>
                  <td role="cell" data-label="Thao tác">
                    {shift.date < today ? <span>Đã qua</span> : <div className="admin-row-actions">
                      <Button label={`Sửa giờ ${name}`} tooltip="Sửa giờ" icon={<Icon icon={Pencil} size="sm" />} isIconOnly variant="ghost" onClick={() => open({ kind: 'edit', shift })} />
                      <Button label={`${shift.active ? 'Cho nghỉ' : 'Bật lại'} ${name}`} tooltip={shift.active ? 'Cho nghỉ' : 'Bật lại ca'}
                        icon={<Icon icon={shift.active ? PowerOff : Power} size="sm" />} isIconOnly variant="ghost" onClick={() => open({ kind: 'status', shift })} />
                    </div>}
                  </td>
                </tr>;
              })}
            </tbody>
          </table>}
      </section>
    </AdminLayout>

    <AppointmentsDrawer shift={viewed} selectedId={selectedId} isOpen={drawerOpen} onShowAll={() => setSelectedId(undefined)} onClose={() => setDrawerOpen(false)} />
    <WorkspaceDialog id="create-shifts" open={dialog?.kind === 'create'} title="Tạo ca làm việc" fallbackFocus={filterRef} onClose={close}>
      <CreateShiftsForm {...form} staff={staff} initialFrom={(view === 'table' ? week : day) > today ? (view === 'table' ? week : day) : today}
        onCreate={values => void save(async () => {
          const { created, skipped } = await shiftsApi.create(values);
          return `Đã tạo ${created} ca.${skipped ? ` Bỏ qua ${skipped} ca bị trùng giờ.` : ''}`;
        })} />
    </WorkspaceDialog>
    <WorkspaceDialog id="edit-shift" open={dialog?.kind === 'edit'} title="Sửa giờ làm" fallbackFocus={filterRef} onClose={close}>
      {selected && <EditShiftForm key={selected.id} {...form} shift={selected}
        onSave={hours => void save(async () => { await shiftsApi.update(selected.id, hours); return 'Đã cập nhật giờ làm.'; })} />}
    </WorkspaceDialog>
    <WorkspaceDialog id="shift-status" open={dialog?.kind === 'status'} title={selected?.active ? 'Cho nghỉ ca này?' : 'Bật lại ca?'} descriptionId="shift-status-description" fallbackFocus={filterRef} onClose={close}>
      {selected?.active && <LeaveForm key={selected.id} {...form} shift={selected} reportError={reportError} onReload={() => setWriteError('')}
        onConfirm={appointments => void save(async () => {
          const moved = await shiftsApi.grantLeave(selected.id, appointments);
          return `Đã cho ${selected.staffName} nghỉ.${moved ? ` Đã chuyển ${moved} lịch hẹn cho người khác.` : ''}`;
        })} />}
      {selected && !selected.active && <div className="admin-form">
        <Text as="p" id="shift-status-description" className="admin-form-hint">
          {selected.staffName} · {displayDate(selected.date, true)} · {selected.starts} – {selected.ends}.{' '}
          Khách sẽ đặt lại được lịch vào ca này. Lịch hẹn đã chuyển cho người khác vẫn giữ nguyên.
        </Text>
        {writeError && <Text as="p" className="account-form-error" role="alert">{writeError}</Text>}
        <div className="admin-dialog-actions">
          <button className="admin-secondary-button" type="button" disabled={busy} onClick={close}>Hủy</button>
          <Button className="spa-button" label={busy ? 'Đang lưu…' : 'Bật lại ca'} isDisabled={busy} variant="primary"
            onClick={() => void save(async () => { await shiftsApi.update(selected.id, { active: true }); return 'Đã bật lại ca.'; })} />
        </div>
      </div>}
    </WorkspaceDialog>
    <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
  </>;
}
