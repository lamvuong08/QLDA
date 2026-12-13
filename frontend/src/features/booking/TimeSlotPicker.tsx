import { Check, Moon, Sun, Sunrise } from 'lucide-react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';

const groups = [
  { label: 'Buổi sáng', from: '00:00', to: '12:00', Icon: Sunrise },
  { label: 'Buổi chiều', from: '12:00', to: '18:00', Icon: Sun },
  { label: 'Buổi tối', from: '18:00', to: '24:00', Icon: Moon },
];

export function TimeSlotPicker({ times, time: selectedTime, onSelect }: {
  times: string[]; time: string; onSelect: (time: string) => void;
}) {
  return <>
    {groups.map(({ label, from, to, Icon }) => {
      const groupTimes = times.filter(time => time >= from && time < to);
      if (!groupTimes.length) return null;
      return <section className="booking-time-group" key={label} aria-label={label}>
        <Heading level={3} className="booking-group-title"><Icon size={18} aria-hidden="true" />{label}</Heading>
        <Stack className="booking-time-grid" role="group" aria-label={label}>
          {groupTimes.map(time => <button key={time} type="button" className={`booking-time-slot${selectedTime === time ? ' is-selected' : ''}`} aria-pressed={selectedTime === time} onClick={() => onSelect(time)}>
            {time}{selectedTime === time && <Check size={12} aria-hidden="true" />}
          </button>)}
        </Stack>
      </section>;
    })}
    <ul className="booking-slot-legend" aria-label="Chú thích khung giờ">
      <li><i aria-hidden="true" />Còn trống</li>
      <li><i className="is-selected" aria-hidden="true"><Check size={12} /></i>Đang chọn</li>
    </ul>
  </>;
}
