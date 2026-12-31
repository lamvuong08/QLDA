import { useEffect, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Clock, UserRound } from 'lucide-react';
import { appointmentStatuses } from '../admin-shifts/appointments';
import { addDays, isoWeekday, weekdayLabels, weekStart } from '../admin-shifts/shifts';
import { displayDate, spaNow } from '../booking/model';
import { calendarAppointments, durationMinutes, hourRange, placeAppointments, statusOrder, toMinutes } from './model';
import type { StaffAppointment } from './model';
import { DateField } from './StaffAppointmentParts';

const pxPerMinute = 1.2; // 72px per hour — compact, readable, proportional
const overlapLaneWidth = 9.75; // rem per overlapping lane
const weekBaseWidth = 8.25; // rem per day so 7 days fit comfortably on 1366px+

type Props = {
  items: StaffAppointment[]; mode: 'day' | 'week'; date: string; today: string; showStaffName?: boolean;
  onMode: (mode: 'day' | 'week') => void; onDate: (date: string) => void; onOpen: (item: StaffAppointment) => void;
};

export function AppointmentCalendar({ items, mode, date, today, showStaffName = false, onMode, onDate, onOpen }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const days = mode === 'day' ? [date] : Array.from({ length: 7 }, (_, index) => addDays(weekStart(date), index));
  const step = mode === 'day' ? 1 : 7;
  const activeItems = useMemo(() => calendarAppointments(items), [items]);
  const visible = useMemo(() => activeItems.filter(item => days.includes(item.date)), [activeItems, mode, date]);
  const range = useMemo(() => hourRange(visible), [visible]);
  const hours = Array.from({ length: range.last - range.first }, (_, index) => range.first + index);
  const height = hours.length * 60 * pxPerMinute;
  const title = mode === 'day' ? displayDate(date, true) : `${displayDate(days[0])} – ${displayDate(days[6])}`;
  const isCurrentPeriod = mode === 'day' ? date === today : weekStart(date) === weekStart(today);
  const now = spaNow();
  const nowTop = (toMinutes(now.time) - range.first * 60) * pxPerMinute;
  const present = [...new Set(visible.map(item => item.status).filter(Boolean))].sort((a, b) => statusOrder.indexOf(a!) - statusOrder.indexOf(b!));

  // Scroll smoothly near the first appointment (or current hour) so staff don't stare at empty early morning rows.
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const first = visible.length ? Math.min(...visible.map(item => toMinutes(item.starts))) : days.includes(today) ? toMinutes(now.time) : 8 * 60;
    box.scrollTop = Math.max(0, (first - range.first * 60) * pxPerMinute - 28);
  }, [mode, date, visible.length, range.first, today, now.time]);

  return (
    <section className="sa-card sa-calendar" aria-label="Lịch hẹn dạng lịch">
      <header className="sa-cal-toolbar">
        <div className="sa-nav-group" role="group" aria-label="Điều hướng thời gian">
          <button type="button" className="sa-btn sa-btn-sm" onClick={() => onDate(addDays(date, -step))} aria-label={mode === 'day' ? 'Ngày trước' : 'Tuần trước'}>
            <ChevronLeft size={15} aria-hidden="true" /><span>Trước</span>
          </button>
          <button type="button" className="sa-btn sa-btn-sm" data-active={isCurrentPeriod || undefined} onClick={() => onDate(today)}>
            Hôm nay
          </button>
          <button type="button" className="sa-btn sa-btn-sm" onClick={() => onDate(addDays(date, step))} aria-label={mode === 'day' ? 'Ngày sau' : 'Tuần sau'}>
            <span>Sau</span><ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="sa-cal-heading">
          <h2 className="sa-cal-title" aria-live="polite">{title}</h2>
          <span className="sa-cal-count">{visible.length > 0 ? `${visible.length} lịch hẹn` : 'Chưa có lịch hẹn'}</span>
        </div>

        <div className="sa-cal-controls">
          <DateField value={date} compact ariaLabel="Chọn ngày xem lịch" onChange={onDate} />
          <div className="sa-segmented sa-segmented-sm" role="group" aria-label="Chế độ xem lịch">
            <button type="button" aria-pressed={mode === 'day'} onClick={() => onMode('day')}>Ngày</button>
            <button type="button" aria-pressed={mode === 'week'} onClick={() => onMode('week')}>Tuần</button>
          </div>
        </div>
      </header>

      {present.length > 0 && (
        <ul className="sa-legend" aria-label="Chú thích trạng thái">
          {present.map(status => (
            <li key={status}>
              <span className={`sa-dot sa-status-${status}`} aria-hidden="true" />
              {appointmentStatuses[status!].label}
            </li>
          ))}
        </ul>
      )}

      <div className="sa-scroll" ref={scroller} tabIndex={0} role="region" aria-label="Khung giờ lịch hẹn">
        <div className={`sa-grid sa-grid-${mode}`}>
          <div className="sa-axis" aria-hidden="true">
            <div className="sa-axis-corner">Giờ</div>
            <div className="sa-axis-body" style={{ height: `${height}px` }}>
              {hours.map(hour => (
                <span key={hour} style={{ top: `${(hour - range.first) * 60 * pxPerMinute}px` }}>
                  {String(hour).padStart(2, '0')}:00
                </span>
              ))}
            </div>
          </div>

          {days.map(day => {
            const placed = placeAppointments(activeItems.filter(item => item.date === day));
            const lanes = Math.max(1, ...placed.map(item => item.lanes));
            const minWidth = lanes > 1 ? `${lanes * overlapLaneWidth}rem` : mode === 'week' ? `${weekBaseWidth}rem` : '18rem';
            const isToday = day === today;
            const headLabel = mode === 'day'
              ? displayDate(day, true)
              : `${weekdayLabels[isoWeekday(day) - 1]} · ${displayDate(day).slice(0, 5)}`;

            return (
              <div key={day} className="sa-day" style={{ minWidth }} data-today={isToday || undefined} aria-current={isToday ? 'date' : undefined}>
                <h3 className="sa-day-head">
                  <span className="sa-day-name">
                    {headLabel}
                    {isToday && <em className="sa-today-pill">Hôm nay</em>}
                  </span>
                  <small className="sa-day-count">{placed.length > 0 ? `${placed.length} lịch` : 'Trống'}</small>
                </h3>

                <div className="sa-day-body" style={{ height: `${height}px` }}>
                  {hours.map(hour => (
                    <div key={hour} className="sa-hour-cell" style={{ top: `${(hour - range.first) * 60 * pxPerMinute}px`, height: `${60 * pxPerMinute}px` }} aria-hidden="true" />
                  ))}
                  {isToday && nowTop >= 0 && nowTop <= height && (
                    <div className="sa-now" style={{ top: `${nowTop}px` }} aria-hidden="true" />
                  )}

                  {placed.map(item => {
                    const mins = durationMinutes(item);
                    const top = (toMinutes(item.starts) - range.first * 60) * pxPerMinute;
                    const size = Math.max(mins * pxPerMinute, 42);
                    const compact = size < 58;
                    const label = item.status ? appointmentStatuses[item.status].label : '';
                    const singleDayLane = mode === 'day' && item.lanes === 1;
                    const left = singleDayLane ? '0.625rem' : `calc(${(item.lane / item.lanes) * 100}% + 0.25rem)`;
                    const width = singleDayLane ? 'min(34rem, calc(100% - 1.25rem))' : `calc(${100 / item.lanes}% - 0.5rem)`;

                    const ariaLabel = showStaffName
                      ? `${item.starts} đến ${item.ends}, ${item.customerName}, ${item.serviceName}, Nhân viên ${item.staffName}${label ? ', ' + label : ''}`
                      : `${item.starts} đến ${item.ends}, ${item.customerName}, ${item.serviceName}${label ? ', ' + label : ''}`;

                    return (
                      <button key={item.id} type="button"
                        className={`sa-event sa-status-${item.status ?? 'NONE'}${compact ? ' sa-event-compact' : ''}`}
                        aria-haspopup="dialog"
                        style={{ top: `${top + 1}px`, height: `${size - 2}px`, left, width }}
                        aria-label={ariaLabel}
                        onClick={() => onOpen(item)}>
                        <span className="sa-event-head">
                          <strong className="sa-event-name">{item.customerName}</strong>
                          {label && <span className="sa-event-badge">{label}</span>}
                        </span>
                        {!compact && <span className="sa-event-service">{item.serviceName}</span>}
                        {!compact && showStaffName && (
                          <span className="sa-event-staff">
                            <UserRound size={11} aria-hidden="true" />
                            <span>{item.staffName}</span>
                          </span>
                        )}
                        <span className="sa-event-meta">
                          <Clock size={11} aria-hidden="true" />
                          <span>{item.starts} – {item.ends}</span>
                          {compact && showStaffName && <span className="sa-event-inline-staff">· NV: {item.staffName}</span>}
                          {compact && <span className="sa-event-inline-service">· {item.serviceName}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {visible.length === 0 && (
        <footer className="sa-cal-empty" role="status">
          Không có lịch hẹn nào trong {mode === 'day' ? 'ngày' : 'tuần'} đang chọn.
        </footer>
      )}
    </section>
  );
}
