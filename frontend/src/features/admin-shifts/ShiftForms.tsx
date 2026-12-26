import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { AdminSelectField } from '../admin/AdminSelectField';
import { displayDate, spaNow } from '../booking/model';
import { addDays, timeOptions, validateHours, validateNewShifts, weekdayLabels, weekdayNames } from './shifts';
import type { NewShiftValues, Shift, StaffOption } from './shifts';

type FormProps = { busy: boolean; serverError: string; onCancel: () => void };

function HoursFields({ starts, ends, busy, onChange }: {
  starts: string; ends: string; busy: boolean; onChange: (change: { starts?: string; ends?: string }) => void;
}) {
  const options = (value: string) => timeOptions(value).map(time => ({ value: time, label: time }));
  return <div className="shift-form-row">
    <AdminSelectField id="shift-starts" name="starts" label="Giờ bắt đầu" value={starts} disabled={busy} options={options(starts)} onChange={value => onChange({ starts: value })} />
    <AdminSelectField id="shift-ends" name="ends" label="Giờ kết thúc" value={ends} disabled={busy} options={options(ends)} onChange={value => onChange({ ends: value })} />
  </div>;
}

function FormFooter({ busy, error, label, onCancel }: { busy: boolean; error: string; label: string; onCancel: () => void }) {
  return <>
    {error && <Text as="p" className="account-form-error" role="alert">{error}</Text>}
    <div className="admin-dialog-actions">
      <button className="admin-secondary-button" type="button" disabled={busy} onClick={onCancel}>Hủy</button>
      <Button className="spa-button" label={busy ? 'Đang lưu…' : label} isDisabled={busy} variant="primary" type="submit" />
    </div>
  </>;
}

export function CreateShiftsForm({ staff, initialFrom, busy, serverError, onCancel, onCreate }: FormProps & {
  staff: StaffOption[]; initialFrom: string; onCreate: (values: NewShiftValues) => void;
}) {
  const today = spaNow().date;
  const [values, setValues] = useState<NewShiftValues>({
    staffIds: staff.map(item => item.id), from: initialFrom, to: addDays(initialFrom, 6),
    weekdays: [1, 2, 3, 4, 5, 6, 7], starts: '09:00', ends: '17:00',
  });
  const [error, setError] = useState('');
  function change(next: Partial<NewShiftValues>) { setValues(previous => ({ ...previous, ...next })); setError(''); }
  const toggle = (list: number[], value: number) => list.includes(value) ? list.filter(item => item !== value) : [...list, value];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const problem = validateNewShifts(values);
    setError(problem);
    if (!problem) onCreate(values);
  }

  return <form className="admin-form" onSubmit={submit} noValidate>
    <fieldset className="shift-choices" disabled={busy}>
      <legend>Nhân viên</legend>
      {staff.length ? staff.map(item => <label key={item.id}>
        <input type="checkbox" checked={values.staffIds.includes(item.id)} onChange={() => change({ staffIds: toggle(values.staffIds, item.id) })} />
        <span>{item.name}</span>
      </label>) : <Text as="p" className="admin-form-hint">Chưa có tài khoản nhân viên đang hoạt động.</Text>}
    </fieldset>
    <div className="shift-form-row">
      <label className="shift-date"><span>Từ ngày</span>
        <input type="date" value={values.from} min={today} disabled={busy} required onChange={event => change({ from: event.target.value })} />
      </label>
      <label className="shift-date"><span>Đến ngày</span>
        <input type="date" value={values.to} min={values.from || today} disabled={busy} required onChange={event => change({ to: event.target.value })} />
      </label>
    </div>
    <fieldset className="shift-choices" disabled={busy}>
      <legend>Áp dụng vào</legend>
      {weekdayLabels.map((label, index) => <label key={label}>
        <input type="checkbox" aria-label={weekdayNames[index]} checked={values.weekdays.includes(index + 1)} onChange={() => change({ weekdays: toggle(values.weekdays, index + 1) })} />
        <span aria-hidden="true">{label}</span>
      </label>)}
    </fieldset>
    <HoursFields starts={values.starts} ends={values.ends} busy={busy} onChange={change} />
    <Text as="p" className="admin-form-hint">Ngày nhân viên đã có ca trùng giờ sẽ được bỏ qua.</Text>
    <FormFooter busy={busy} error={error || serverError} label="Tạo ca" onCancel={onCancel} />
  </form>;
}

export function EditShiftForm({ shift, busy, serverError, onCancel, onSave }: FormProps & {
  shift: Shift; onSave: (hours: { starts: string; ends: string }) => void;
}) {
  const [hours, setHours] = useState({ starts: shift.starts, ends: shift.ends });
  const [error, setError] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const problem = validateHours(hours.starts, hours.ends);
    setError(problem);
    if (!problem) onSave(hours);
  }

  return <form className="admin-form" onSubmit={submit} noValidate>
    <Text as="p" className="admin-form-hint">{shift.staffName} · {displayDate(shift.date, true)}</Text>
    <HoursFields {...hours} busy={busy} onChange={change => { setHours(previous => ({ ...previous, ...change })); setError(''); }} />
    <FormFooter busy={busy} error={error || serverError} label="Lưu thay đổi" onCancel={onCancel} />
  </form>;
}
