import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { displayDate } from '../booking/model';
import { shiftsApi } from './shifts.api';
import type { LeaveAppointment } from './shifts.api';
import type { Shift } from './shifts';

type PlanState = { status: 'loading' } | { status: 'ready'; appointments: LeaveAppointment[] } | { status: 'error'; message: string };

const reasons = { NO_STAFF: 'Chưa có người thay', IN_PROGRESS: 'Khách đang được phục vụ' };

export function LeaveForm({ shift, busy, serverError, onCancel, onReload, onConfirm, reportError }: {
  shift: Shift; busy: boolean; serverError: string; onCancel: () => void; onReload: () => void;
  onConfirm: (appointments: LeaveAppointment[]) => void; reportError: (cause: unknown) => string;
}) {
  const [attempt, setAttempt] = useState(0);
  const [plan, setPlan] = useState<PlanState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    setPlan({ status: 'loading' });
    shiftsApi.leavePlan(shift.id).then(appointments => {
      if (active) setPlan({ status: 'ready', appointments });
    }).catch(cause => {
      if (active) setPlan({ status: 'error', message: reportError(cause) });
    });
    return () => { active = false; };
  }, [shift.id, attempt, reportError]);

  const appointments = plan.status === 'ready' ? plan.appointments : [];
  const waiting = appointments.filter(item => item.reason === 'NO_STAFF').length;
  const inProgress = appointments.some(item => item.reason === 'IN_PROGRESS');
  const error = plan.status === 'error' ? plan.message : plan.status === 'ready' ? serverError : '';

  return <div className="admin-form">
    <Text as="p" id="shift-status-description" className="admin-form-hint">
      {shift.staffName} · {displayDate(shift.date, true)} · {shift.starts} – {shift.ends}
    </Text>
    {plan.status === 'loading' && <Text as="p" role="status">Đang tìm người thay…</Text>}
    {plan.status === 'ready' && (appointments.length ? <>
      <Text as="p">Khách giữ nguyên giờ hẹn. Người làm thay:</Text>
      <ul className="shift-leave-list">
        {appointments.map(item => <li key={item.id}>
          <strong>{item.starts} – {item.ends}</strong>
          <span>{item.customerName} · {item.serviceName}</span>
          {item.reason ? <span className="shift-leave-blocked">{reasons[item.reason]}</span>
            : <span className="shift-leave-staff">{shift.staffName} → {item.replacement?.name}</span>}
        </li>)}
      </ul>
      {waiting > 0 && <Text as="p" className="account-form-error" role="alert">Còn {waiting} lịch hẹn chưa có người thay. Hãy tạo ca cho nhân viên khác vào giờ đó rồi mở lại mục này.</Text>}
      {inProgress && <Text as="p" className="account-form-error" role="alert">Hãy cho nghỉ sau khi phục vụ xong khách hiện tại.</Text>}
    </> : <Text as="p">Ca này không có lịch hẹn nào cần chuyển.</Text>)}
    {error && <Text as="p" className="account-form-error" role="alert">{error}</Text>}
    <div className="admin-dialog-actions">
      <button className="admin-secondary-button" type="button" disabled={busy} onClick={onCancel}>Hủy</button>
      {error ? <Button className="spa-button" label="Tải lại danh sách" isDisabled={busy} variant="primary" onClick={() => { onReload(); setAttempt(value => value + 1); }} />
        : <Button className="spa-button" label={busy ? 'Đang lưu…' : 'Cho nghỉ'} variant="primary"
          isDisabled={busy || plan.status !== 'ready' || waiting > 0 || inProgress} onClick={() => onConfirm(appointments)} />}
    </div>
  </div>;
}
