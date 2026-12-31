import type { ReactNode } from 'react';
import { CalendarDays, Clock, Info, Wallet } from 'lucide-react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import type { BookingService } from './booking.api';
import { serviceImage } from './serviceImage';
import { displayDate, endTime } from './model';
import type { BookingSelection } from './model';

export function BookingDetailCard({ service, selection, children }: {
  service: BookingService; selection: BookingSelection; children: ReactNode;
}) {
  return <section className="booking-details-card" aria-labelledby="booking-details-title">
    <Heading level={2} id="booking-details-title" className="booking-details-title">Chi tiết lịch hẹn</Heading>
    <Stack className="booking-detail-service">
      <img src={serviceImage(service)} alt="" width="88" height="80" loading="lazy" />
      <Stack className="booking-service-copy">
        <Heading level={3} className="booking-service-name">{service.title}</Heading>
        <Text className="booking-muted">{service.duration} phút</Text>
      </Stack>
    </Stack>
    <dl className="booking-detail-rows">
      <dt><CalendarDays size={18} aria-hidden="true" />Ngày hẹn</dt>
      <dd className="booking-detail-date">{displayDate(selection.date, true)}</dd>
      <dt><Clock size={18} aria-hidden="true" />Thời gian dự kiến</dt>
      <dd>{selection.time} – {endTime(selection.time, service.duration)}</dd>
      <dt><Wallet size={18} aria-hidden="true" />Thanh toán</dt>
      <dd>Tại spa</dd>
    </dl>
    <Stack className="booking-detail-total">
      <Text className="booking-muted">Tổng chi phí dự kiến</Text>
      <Text className="booking-price">{service.price}</Text>
    </Stack>
    {children}
    <Text as="p" className="booking-payment-note"><Info size={18} aria-hidden="true" />Dịch vụ lẻ được thanh toán trực tiếp tại spa.</Text>
  </section>;
}
