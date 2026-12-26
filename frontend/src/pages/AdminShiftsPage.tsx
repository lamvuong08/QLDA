import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Pencil, Plus, Power, PowerOff } from 'lucide-react';
import { FeatureNotice } from '../components/FeatureNotice';
import { WorkspaceDialog } from '../components/WorkspaceDialog';
import { useAuth } from '../context/AuthContext';
import { CreateShiftsForm, EditShiftForm } from '../features/admin-shifts/ShiftForms';
import { shiftErrorMessage, shiftsApi } from '../features/admin-shifts/shifts.api';
import type { ShiftWeek } from '../features/admin-shifts/shifts.api';
import { addDays, weekStart } from '../features/admin-shifts/shifts';
import type { Shift } from '../features/admin-shifts/shifts';
import { displayDate, spaNow } from '../features/booking/model';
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
  const [week, setWeek] = useState(() => weekStart(today));
  const [staffId, setStaffId] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const [dialog, setDialog] = useState<ShiftDialog | null>(null);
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
  const statusAction = selected?.active ? 'Tắt ca' : 'Bật lại ca';
  const form = { busy, serverError: writeError, onCancel: close };

  return <>
    <AdminLayout activeItem="schedules" title="Lịch làm việc"
      description="Khách chỉ đặt được lịch trong giờ có nhân viên đang có ca." onUnavailable={notice.showUpcoming}>
      <div className="admin-toolbar">
        <Stack direction="horizontal" className="shift-week-nav" role="group" aria-label="Chọn tuần">
          <Button className="admin-secondary-button" label="Tuần trước" onClick={() => setWeek(addDays(week, -7))} />
          <Button className="admin-secondary-button" label="Tuần này" isDisabled={week === weekStart(today)} onClick={() => setWeek(weekStart(today))} />
          <Button className="admin-secondary-button" label="Tuần sau" onClick={() => setWeek(addDays(week, 7))} />
        </Stack>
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
          <Heading level={2} id="shifts-heading" className="admin-card-title">{displayDate(week)} – {displayDate(lastDay)}</Heading>
          {list.status === 'ready' && <Text as="p" className="admin-result-count" role="status">{list.data.shifts.filter(shift => shift.active).length} ca đang mở</Text>}
        </header>
        {list.status === 'loading' ? <Text as="p" className="admin-empty" role="status">Đang tải ca làm việc…</Text>
          : list.status === 'error' ? <Stack className="admin-empty" gap={2} align="center">
            <Text as="p" role="alert">{list.message}</Text>
            <Button className="admin-secondary-button" label="Thử lại" onClick={() => setAttempt(value => value + 1)} />
          </Stack>
          : !list.data.shifts.length ? <Text as="p" className="admin-empty">Tuần này chưa có ca nào nên khách chưa thể đặt lịch. Bấm “Tạo ca” để thêm.</Text>
          : <table className="admin-table" role="table" aria-labelledby="shifts-heading">
            <thead role="rowgroup"><tr role="row">
              {['Ngày', 'Nhân viên', 'Giờ làm', 'Trạng thái', 'Thao tác'].map(label => <th key={label} role="columnheader" scope="col">{label}</th>)}
            </tr></thead>
            <tbody role="rowgroup">
              {list.data.shifts.map(shift => {
                const name = `ca của ${shift.staffName} ngày ${displayDate(shift.date)}`;
                return <tr key={shift.id} role="row">
                  <td role="cell" data-label="Ngày"><span>{displayDate(shift.date, true)}</span></td>
                  <td role="cell" data-label="Nhân viên"><span>{shift.staffName}</span></td>
                  <td role="cell" data-label="Giờ làm"><span>{shift.starts} – {shift.ends}</span></td>
                  <td role="cell" data-label="Trạng thái"><Badge variant={shift.active ? 'success' : 'neutral'} label={shift.active ? 'Đang mở' : 'Đã tắt'} /></td>
                  <td role="cell" data-label="Thao tác">
                    {shift.date < today ? <span>Đã qua</span> : <div className="admin-row-actions">
                      <Button label={`Sửa giờ ${name}`} tooltip="Sửa giờ" icon={<Icon icon={Pencil} size="sm" />} isIconOnly variant="ghost" onClick={() => open({ kind: 'edit', shift })} />
                      <Button label={`${shift.active ? 'Tắt' : 'Bật lại'} ${name}`} tooltip={shift.active ? 'Tắt ca' : 'Bật lại ca'}
                        icon={<Icon icon={shift.active ? PowerOff : Power} size="sm" />} isIconOnly variant="ghost" onClick={() => open({ kind: 'status', shift })} />
                    </div>}
                  </td>
                </tr>;
              })}
            </tbody>
          </table>}
      </section>
    </AdminLayout>

    <WorkspaceDialog id="create-shifts" open={dialog?.kind === 'create'} title="Tạo ca làm việc" fallbackFocus={filterRef} onClose={close}>
      <CreateShiftsForm {...form} staff={staff} initialFrom={week > today ? week : today}
        onCreate={values => void save(async () => {
          const { created, skipped } = await shiftsApi.create(values);
          return `Đã tạo ${created} ca.${skipped ? ` Bỏ qua ${skipped} ca bị trùng giờ.` : ''}`;
        })} />
    </WorkspaceDialog>
    <WorkspaceDialog id="edit-shift" open={dialog?.kind === 'edit'} title="Sửa giờ làm" fallbackFocus={filterRef} onClose={close}>
      {selected && <EditShiftForm key={selected.id} {...form} shift={selected}
        onSave={hours => void save(async () => { await shiftsApi.update(selected.id, hours); return 'Đã cập nhật giờ làm.'; })} />}
    </WorkspaceDialog>
    <WorkspaceDialog id="shift-status" open={dialog?.kind === 'status'} title={`${statusAction}?`} descriptionId="shift-status-description" fallbackFocus={filterRef} onClose={close}>
      {selected && <div className="admin-form">
        <Text as="p" id="shift-status-description" className="admin-form-hint">
          {selected.staffName} · {displayDate(selected.date, true)} · {selected.starts} – {selected.ends}.{' '}
          {selected.active ? 'Khách sẽ không đặt được lịch vào ca này nữa.' : 'Khách sẽ đặt lại được lịch vào ca này.'}
        </Text>
        {writeError && <Text as="p" className="account-form-error" role="alert">{writeError}</Text>}
        <div className="admin-dialog-actions">
          <button className="admin-secondary-button" type="button" disabled={busy} onClick={close}>Hủy</button>
          <Button className="spa-button" label={busy ? 'Đang lưu…' : statusAction} isDisabled={busy} variant={selected.active ? 'destructive' : 'primary'}
            onClick={() => void save(async () => {
              const shift = await shiftsApi.update(selected.id, { active: !selected.active });
              return shift.active ? 'Đã bật lại ca.' : 'Đã tắt ca.';
            })} />
        </div>
      </div>}
    </WorkspaceDialog>
    <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
  </>;
}
