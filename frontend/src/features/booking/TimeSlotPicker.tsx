import { Check, Moon, Sun, Sunrise } from 'lucide-react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { slotState, timeSlotGroups } from './model';

const icons = [Sunrise, Sun, Moon];

export function TimeSlotPicker({ date, time: selectedTime, now, onSelect }: {
  date: string; time: string; now: Date; onSelect: (time: string) => void;
}) {
  return <>
    {timeSlotGroups.map((group, index) => {
      const Icon = icons[index];
      return <section className="booking-time-group" key={group.label} aria-label={group.label}>
        <Heading level={3} className="booking-group-title"><Icon size={18} aria-hidden="true" />{group.label}</Heading>
        <Stack className="booking-time-grid" role="group" aria-label={group.label}>
          {group.times.map(time => {
            const state = slotState(date, time, now);
            const selected = selectedTime === time && state === 'available';
            return <button key={time} type="button" className={`booking-time-slot${selected ? ' is-selected' : ''}`} disabled={state !== 'available'} aria-pressed={selected} aria-label={`${time} · ${state === 'past' ? 'Đã qua' : state === 'occupied' ? 'Không khả dụng' : selected ? 'Đang chọn' : 'Còn trống'}`} onClick={() => onSelect(time)}>
              {time}{selected && <Check size={12} aria-hidden="true" />}
            </button>;
          })}
        </Stack>
      </section>;
    })}
    <ul className="booking-slot-legend" aria-label="Chú thích khung giờ">
      <li><i aria-hidden="true" />Còn trống</li>
      <li><i className="is-selected" aria-hidden="true"><Check size={12} /></i>Đang chọn</li>
      <li><i className="is-unavailable" aria-hidden="true">−</i>Không khả dụng</li>
    </ul>
    <Text as="p" className="booking-muted">Khung giờ minh họa, chưa phản ánh lịch trống thực tế.</Text>
  </>;
}
