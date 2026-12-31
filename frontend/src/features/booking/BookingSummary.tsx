import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import type { BookingService } from './booking.api';
import { serviceImage } from './serviceImage';
import { displayDate, endTime } from './model';
import type { BookingSelection } from './model';

export function BookingSummary({ service, selection, canContinue, onContinue }: {
  service: BookingService; selection: BookingSelection; canContinue: boolean; onContinue: () => void;
}) {
  return <section className="booking-summary" aria-labelledby="booking-summary-title">
    <Heading level={2} id="booking-summary-title" className="booking-card-title">Tóm tắt lịch hẹn</Heading>
    <Stack className="booking-summary-content">
      <Stack className="booking-summary-service">
        <img src={serviceImage(service)} alt="" width="80" height="64" loading="lazy" />
        <Stack className="booking-service-copy"><Text className="booking-service-name">{service.title}</Text><Text className="booking-muted">{service.duration} phút</Text></Stack>
      </Stack>
      <dl className="booking-summary-schedule" aria-live="polite">
        <dt>Ngày hẹn</dt><dd>{displayDate(selection.date)}</dd>
        <dt>Thời gian dự kiến</dt><dd>{canContinue ? `${selection.time} – ${endTime(selection.time, service.duration)}` : 'Chưa chọn giờ khả dụng'}</dd>
      </dl>
      <Stack className="booking-summary-action">
        <Text className="booking-muted">Tổng chi phí dự kiến</Text>
        <Text className="booking-price">{service.price}</Text>
        <Button className="spa-button booking-continue" label="Tiếp tục xác nhận" isDisabled={!canContinue} onClick={onContinue} />
      </Stack>
    </Stack>
    {!canContinue && <Text as="p" className="booking-muted" role="status">Vui lòng chọn ngày và khung giờ còn trống để tiếp tục.</Text>}
  </section>;
}
