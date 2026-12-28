import { useMemo } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, isoWeekday, weekdayLabels, weekStart } from '../admin-shifts/shifts';
import { displayDate } from '../booking/model';
import { hourRange, placeAppointments, statusLabel, toMinutes } from './model';
import type { StaffAppointment } from './model';

const pxPerMinute = 2;
const laneMinWidth = 9.5; // rem

type Props = {
  items: StaffAppointment[]; mode: 'day' | 'week'; date: string; today: string;
  onMode: (mode: 'day' | 'week') => void; onDate: (date: string) => void; onOpen: (item: StaffAppointment) => void;
};

export function AppointmentCalendar({ items, mode, date, today, onMode, onDate, onOpen }: Props) {
  const days = mode === 'day' ? [date] : Array.from({ length: 7 }, (_, index) => addDays(weekStart(date), index));
  const step = mode === 'day' ? 1 : 7;
  const range = useMemo(() => hourRange(items.filter(item => days.includes(item.date))), [items, mode, date]);
  const hours = Array.from({ length: range.last - range.first }, (_, index) => range.first + index);
  const height = hours.length * 60 * pxPerMinute;
  const title = mode === 'day' ? displayDate(date, true) : `${displayDate(days[0])} – ${displayDate(days[6])}`;

  return (
    <section className="sa-calendar" aria-label="Lịch hẹn dạng lịch">
      <div className="sa-toolbar">
        <div className="sa-toolbar-group">
          <Button variant="secondary" label="Trước" icon={<ChevronLeft size={16} aria-hidden="true" />} onClick={() => onDate(addDays(date, -step))} />
          <Button variant="secondary" label="Hôm nay" onClick={() => onDate(today)} />
          <Button variant="secondary" label="Sau" icon={<ChevronRight size={16} aria-hidden="true" />} onClick={() => onDate(addDays(date, step))} />
        </div>
        <strong className="sa-range" aria-live="polite">{title}</strong>
        <div className="sa-toolbar-group" role="group" aria-label="Chế độ xem">
          <Button variant={mode === 'day' ? 'primary' : 'secondary'} label="Ngày" aria-pressed={mode === 'day'} onClick={() => onMode('day')} />
          <Button variant={mode === 'week' ? 'primary' : 'secondary'} label="Tuần" aria-pressed={mode === 'week'} onClick={() => onMode('week')} />
        </div>
      </div>
      <div className="sa-scroll" tabIndex={0} role="region" aria-label="Khung giờ lịch hẹn">
        <div className="sa-grid">
          <div className="sa-axis" style={{ height: `${height}px` }} aria-hidden="true">
            {hours.map(hour => <span key={hour} style={{ top: `${(hour - range.first) * 60 * pxPerMinute}px` }}>{String(hour).padStart(2, '0')}:00</span>)}
          </div>
          {days.map(day => {
            const placed = placeAppointments(items.filter(item => item.date === day));
            const lanes = Math.max(1, ...placed.map(item => item.lanes));
            return (
              <div key={day} className="sa-day" style={{ minWidth: `${lanes * laneMinWidth}rem` }} aria-current={day === today ? 'date' : undefined}>
                <h3 className="sa-day-head">{weekdayLabels[isoWeekday(day) - 1]} {displayDate(day).slice(0, 5)}{day === today ? ' · Hôm nay' : ''}<span>{placed.length} lịch</span></h3>
                <div className="sa-day-body" style={{ height: `${height}px` }}>
                  {hours.map(hour => <i key={hour} style={{ top: `${(hour - range.first) * 60 * pxPerMinute}px` }} />)}
                  {placed.map(item => {
                    const top = (toMinutes(item.starts) - range.first * 60) * pxPerMinute;
                    const size = Math.max((toMinutes(item.ends) - toMinutes(item.starts)) * pxPerMinute, 52);
                    return (
                      <button key={item.id} type="button" className={`sa-event sa-status-${item.status ?? 'NONE'}`} aria-haspopup="dialog"
                        style={{ top: `${top}px`, height: `${size - 2}px`, left: `calc(${(item.lane / item.lanes) * 100}% + 2px)`, width: `calc(${100 / item.lanes}% - 4px)` }}
                        aria-label={`${item.starts} đến ${item.ends}, ${item.customerName}, ${item.serviceName}, ${statusLabel(item.status)}`} onClick={() => onOpen(item)}>
                        <strong>{item.customerName}</strong>
                        <span>{item.serviceName}</span>
                        <small>{item.starts} – {item.ends} · {statusLabel(item.status)}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {!days.some(day => items.some(item => item.date === day)) && <p className="sa-empty-hint">Không có lịch hẹn trong {mode === 'day' ? 'ngày' : 'tuần'} này.</p>}
    </section>
  );
}
