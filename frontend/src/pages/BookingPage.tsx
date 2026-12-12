import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Calendar } from '@astryxdesign/core/Calendar';
import type { ISODateString } from '@astryxdesign/core/Calendar';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import { BookingLayout } from '../layouts/BookingLayout';
import { services } from '../features/catalog/data';
import { BookingSummary } from '../features/booking/BookingSummary';
import { TimeSlotPicker } from '../features/booking/TimeSlotPicker';
import { availableSlots, bookingHref, displayDate, initialSelection, parseSelection, slotState, spaNow } from '../features/booking/model';

const serviceIds = services.map(item => item.id);

export function BookingPage() {
  const [selection, setSelection] = useState(() => initialSelection(new URLSearchParams(window.location.search), serviceIds));
  const [now, setNow] = useState(() => new Date());
  const [editingService, setEditingService] = useState(false);
  const [error, setError] = useState('');
  const service = services.find(item => item.id === selection.serviceId)!;
  const canContinue = slotState(selection.date, selection.time, now) === 'available';

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);

  function selectDate(date: string) {
    const times = availableSlots(date);
    setSelection(previous => ({ ...previous, date, time: times.includes(previous.time) ? previous.time : '' }));
    setNow(new Date());
    setError('');
  }

  function continueBooking() {
    const href = bookingHref('/dat-lich/xac-nhan', selection);
    if (!parseSelection(new URL(href, window.location.origin).searchParams, serviceIds)) {
      setNow(new Date());
      setError('Vui lòng chọn ngày và khung giờ còn trống trong tương lai.');
      return;
    }
    window.location.assign(href);
  }

  return <BookingLayout kind="select" title="Đặt lịch hẹn" mobileTitle="Đặt lịch hẹn" subtitle="Chọn thời gian dành riêng cho sự thư thái của bạn." currentStep={editingService ? 1 : 2}>
    <section className="booking-selected-service" aria-label="Dịch vụ đã chọn">
      <img className="booking-service-thumbnail" src={service.image} alt={service.alt} width="112" height="88" />
      <Stack className="booking-service-copy">
        <Text className="booking-muted">Dịch vụ đã chọn</Text>
        <Heading level={2} className="booking-card-title">{service.title}</Heading>
        <Text className="booking-service-meta"><Clock size={16} aria-hidden="true" />{service.duration} phút <b>·</b> {service.price}</Text>
      </Stack>
      <label className="booking-service-field" htmlFor="booking-service">Thay đổi dịch vụ
        <select id="booking-service" value={selection.serviceId} onFocus={() => setEditingService(true)} onBlur={() => setEditingService(false)} onChange={event => {
          setSelection(previous => ({ ...previous, serviceId: event.target.value }));
          setError('');
        }}>
          {services.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
    </section>
    <Stack className="booking-pickers">
      <section className="booking-date-picker" aria-labelledby="booking-date-title">
        <Heading id="booking-date-title" level={2} className="booking-card-title">Chọn ngày</Heading>
        <Text as="p" className="booking-muted">Lịch hẹn theo giờ Việt Nam (GMT+7)</Text>
        <InternationalizationProvider locale="vi-VN">
          <Stack className="booking-calendar">
            <Calendar mode="single" value={selection.date as ISODateString} min={spaNow(now).date as ISODateString} weekStartsOn="mon" hasOutsideDays={false} onChange={value => { if (typeof value === 'string') selectDate(value); }} />
          </Stack>
        </InternationalizationProvider>
        <Text as="p" className="booking-selected-date" aria-live="polite">{displayDate(selection.date, true)}</Text>
        <Text as="p" className="booking-muted">Ngày hôm nay có viền xanh. Ngày đã qua không thể chọn.</Text>
      </section>
      <section className="booking-time-picker" aria-labelledby="booking-time-title">
        <Heading id="booking-time-title" level={2} className="booking-card-title">Chọn khung giờ</Heading>
        <Text as="p" className="booking-time-caption">{displayDate(selection.date)} · {service.duration} phút / liệu trình</Text>
        <TimeSlotPicker date={selection.date} time={selection.time} now={now} onSelect={time => {
          setSelection(previous => ({ ...previous, time }));
          setNow(new Date());
          setError('');
        }} />
      </section>
    </Stack>
    <BookingSummary service={service} selection={selection} canContinue={canContinue} onContinue={continueBooking} />
    {error && <Text as="p" className="booking-error" role="alert">{error}</Text>}
  </BookingLayout>;
}
