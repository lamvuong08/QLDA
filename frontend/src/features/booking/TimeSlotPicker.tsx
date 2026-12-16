import { Check, Moon, Sun, Sunrise } from 'lucide-react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { groupTimes } from './model';

const icons: Record<string, typeof Sun> = { 'Buổi sáng': Sunrise, 'Buổi chiều': Sun, 'Buổi tối': Moon };
export type SlotStatus = 'loading' | 'ready' | 'error';

/** Shows only the start times the booking API reports as free (QLDA-30); taken or elapsed times are not offered. */
export function TimeSlotPicker({ times, status, time: selectedTime, onSelect, onRetry }: {
  times: readonly string[]; status: SlotStatus; time: string; onSelect: (time: string) => void; onRetry: () => void;
}) {
  if (status === 'loading') return <Text as="p" className="booking-muted" role="status">Đang tải khung giờ còn trống…</Text>;
  if (status === 'error') return <Stack className="booking-slot-error" role="alert">
    <Text as="p" className="booking-error">Chưa tải được khung giờ. Vui lòng kiểm tra kết nối rồi thử lại.</Text>
    <Button className="spa-button" label="Thử lại" onClick={onRetry} />
  </Stack>;
  if (!times.length) return <Text as="p" className="booking-muted" role="status">Ngày này không còn khung giờ trống. Vui lòng chọn ngày khác.</Text>;
  return <>
    {groupTimes(times).map(group => {
      const Icon = icons[group.label];
      return <section className="booking-time-group" key={group.label} aria-label={group.label}>
        <Heading level={3} className="booking-group-title"><Icon size={18} aria-hidden="true" />{group.label}</Heading>
        <Stack className="booking-time-grid" role="group" aria-label={group.label}>
          {group.times.map(time => {
            const selected = selectedTime === time;
            return <button key={time} type="button" className={`booking-time-slot${selected ? ' is-selected' : ''}`} aria-pressed={selected} aria-label={`${time} · ${selected ? 'Đang chọn' : 'Còn trống'}`} onClick={() => onSelect(time)}>
              {time}{selected && <Check size={12} aria-hidden="true" />}
            </button>;
          })}
        </Stack>
      </section>;
    })}
    <ul className="booking-slot-legend" aria-label="Chú thích khung giờ">
      <li><i aria-hidden="true" />Còn trống</li>
      <li><i className="is-selected" aria-hidden="true"><Check size={12} /></i>Đang chọn</li>
    </ul>
    <Text as="p" className="booking-muted">Khung giờ trống được cập nhật theo lịch làm việc của spa và có thể thay đổi đến lúc xác nhận.</Text>
  </>;
}
