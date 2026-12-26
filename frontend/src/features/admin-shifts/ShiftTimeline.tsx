import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { Text } from '@astryxdesign/core/Text';
import { TriangleAlert } from 'lucide-react';
import { spaNow } from '../booking/model';
import { appointmentStatuses, appointmentWarnings } from './appointments';
import type { ListedShift } from './appointments';
import { durationText, minutesOf, timelineRange, timelineRows } from './timeline';
import type { Span, TimelineRow } from './timeline';
import type { StaffOption } from './shifts';

const toneCount = 6;
const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

function useSpaNow() {
  const [now, setNow] = useState(() => spaNow());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(spaNow()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function summary({ shifts, cards, freeMinutes }: TimelineRow) {
  if (!shifts.length) return 'Không có ca';
  if (shifts.every(shift => !shift.active)) return 'Ca đã tắt';
  if (shifts.some(shift => !shift.appointments)) return 'Chưa tải được lịch hẹn';
  return `${cards.length} lịch hẹn · ${freeMinutes ? `trống ${durationText(freeMinutes)}` : 'kín lịch'}`;
}

type OpenAppointment = (shift: ListedShift, appointmentId?: number) => void;

/** All staff on one day. Read-only; shifts are managed in the table. */
export function ShiftTimeline({ shifts, staff, date, onOpen }: { shifts: ListedShift[]; staff: StaffOption[]; date: string; onOpen: OpenAppointment }) {
  return <TimelineGrid rows={timelineRows(shifts, staff, date)} dateOf={() => date} heading="Nhân viên" label="Lịch hẹn theo giờ của từng nhân viên"
    emptyText="Ngày này chưa có ca nào nên khách chưa thể đặt lịch. Bấm “Tạo ca” để thêm." colorShifts={shifts} onOpen={onOpen} />;
}

/** Shifts, free time and appointments of every row on a shared time axis. */
export function TimelineGrid({ rows, dateOf, heading, label: gridLabel, emptyText, colorShifts, onOpen }: {
  rows: TimelineRow[]; dateOf: (row: TimelineRow) => string; heading: string; label: string; emptyText: string;
  /** All loaded shifts, so that a service keeps one colour while the shown rows change. */
  colorShifts: ListedShift[]; onOpen: OpenAppointment;
}) {
  const now = useSpaNow();
  const range = timelineRange(rows);
  if (!range) return <Text as="p" className="admin-empty">{emptyText}</Text>;

  const length = range.to - range.from;
  const place = ({ from, to }: Span): CSSProperties => ({ left: `${(from - range.from) / length * 100}%`, width: `${(to - from) / length * 100}%` });
  const hours = Array.from({ length: length / 60 }, (_, index) => range.from + index * 60);
  const services = [...new Set(colorShifts.flatMap(shift => (shift.appointments ?? []).map(item => item.serviceName)))].sort((a, b) => a.localeCompare(b, 'vi'));
  const current = minutesOf(now.time);
  const inRange = current >= range.from && current <= range.to;
  const nowLine = (row: TimelineRow) => inRange && dateOf(row) === now.date && <span className="timeline-now" style={{ left: `${(current - range.from) / length * 100}%` }} aria-hidden="true" />;

  return <div className="timeline" role="region" aria-label={gridLabel} tabIndex={0} style={{ '--timeline-hours': hours.length } as CSSProperties}>
    <div className="timeline-head" aria-hidden="true">
      <span className="timeline-staff">{heading}</span>
      <div className="timeline-hours">{hours.map(hour => <span key={hour}>{clock(hour)}</span>)}{rows.every(row => dateOf(row) === now.date) && nowLine(rows[0])}</div>
    </div>
    <ul className="timeline-rows">
      {rows.map(row => <li key={row.key} className="timeline-row" style={{ '--timeline-lanes': row.lanes } as CSSProperties}>
        <div className="timeline-staff"><strong>{row.name}</strong><span>{summary(row)}</span></div>
        <div className="timeline-track">
          {row.shifts.map(shift => <div key={shift.id} className="timeline-shift" data-off={!shift.active || undefined}
            style={place({ from: minutesOf(shift.starts), to: minutesOf(shift.ends) })}>
            {!shift.active && <span>Ca đã tắt</span>}
            {shift.active && !shift.appointments && <span className="shift-warning">Chưa tải được lịch hẹn</span>}
          </div>)}
          {row.gaps.map(gap => <span key={gap.from} className="timeline-gap" style={place(gap)} title={`Trống ${clock(gap.from)} – ${clock(gap.to)}`}>
            {gap.to - gap.from >= 30 && 'Trống'}
          </span>)}
          {nowLine(row)}
          {row.cards.map(({ item, shift, lane, ...time }) => {
            const { overlapping, outside } = appointmentWarnings(shift, shift.appointments ?? []);
            const warning = [overlapping.has(item.id) && 'trùng giờ', outside.has(item.id) && 'ngoài giờ làm'].filter(Boolean).join(', ');
            const label = [`${item.starts} – ${item.ends}`, item.customerName, item.serviceName, item.status && appointmentStatuses[item.status].label, warning && `Cảnh báo: ${warning}`].filter(Boolean).join(', ');
            return <button key={item.id} type="button" className="timeline-card" aria-haspopup="dialog" aria-label={label} title={label}
              data-tone={services.indexOf(item.serviceName) % toneCount} data-status={item.status} data-warning={warning ? true : undefined}
              style={{ ...place(time), '--timeline-lane': lane } as CSSProperties} onClick={() => onOpen(shift, item.id)}>
              <strong>{warning && <TriangleAlert size={13} aria-hidden="true" />}{item.starts} – {item.ends}</strong>
              <span>{item.customerName}</span>
              <span>{item.serviceName}</span>
            </button>;
          })}
        </div>
      </li>)}
    </ul>
  </div>;
}
