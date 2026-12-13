import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Calendar } from '@astryxdesign/core/Calendar';
import type { ISODateString } from '@astryxdesign/core/Calendar';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import { BookingLayout } from '../layouts/BookingLayout';
import { BookingSummary } from '../features/booking/BookingSummary';
import { TimeSlotPicker } from '../features/booking/TimeSlotPicker';
import type { SlotStatus } from '../features/booking/TimeSlotPicker';
import { getAvailableSlots, listBookableServices } from '../features/booking/booking.api';
import type { BookingService } from '../features/booking/booking.api';
import { serviceImage } from '../features/booking/serviceImage';
import { bookingHref, displayDate, futureTimes, initialSelection, isFutureSlot, spaNow } from '../features/booking/model';
import type { BookingSelection } from '../features/booking/model';

type ServicesState = { status: 'loading' | 'ready' | 'error'; items: BookingService[] };

export function BookingPage() {
  const [services, setServices] = useState<ServicesState>({ status: 'loading', items: [] });
  const [servicesAttempt, setServicesAttempt] = useState(0);
  const [selection, setSelection] = useState<BookingSelection>({ serviceId: '', date: spaNow().date, time: '' });
  const [slots, setSlots] = useState<{ status: SlotStatus; times: string[] }>({ status: 'loading', times: [] });
  const [slotsAttempt, setSlotsAttempt] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [editingService, setEditingService] = useState(false);
  const [error, setError] = useState('');
  const service = services.items.find(item => item.id === selection.serviceId);
  const times = futureTimes(selection.date, slots.times, now);
  const canContinue = slots.status === 'ready' && times.includes(selection.time);

  // Real catalog IDs from QLDA-29; the URL may preselect a service, date and time.
  useEffect(() => {
    let active = true;
    setServices({ status: 'loading', items: [] });
    listBookableServices().then(items => {
      if (!active) return;
      setServices({ status: 'ready', items });
      setSelection(initialSelection(new URLSearchParams(window.location.search), items.map(item => item.id)));
    }).catch(() => { if (active) setServices({ status: 'error', items: [] }); });
    return () => { active = false; };
  }, [servicesAttempt]);

  // Free start times for the chosen service and date (QLDA-30). Keep the chosen time only if still free.
  useEffect(() => {
    if (!selection.serviceId) return;
    let active = true;
    setSlots({ status: 'loading', times: [] });
    getAvailableSlots(selection.serviceId, selection.date).then(result => {
      if (!active) return;
      setSlots({ status: 'ready', times: result.times });
      const open = futureTimes(selection.date, result.times);
      setSelection(previous => ({ ...previous, time: open.includes(previous.time) ? previous.time : open[0] ?? '' }));
    }).catch(() => { if (active) setSlots({ status: 'error', times: [] }); });
    return () => { active = false; };
  }, [selection.serviceId, selection.date, slotsAttempt]);

  useEffect(() => {
    const tick = () => setNow(new Date());
    // Coming back to the tab re-reads availability, which may have changed meanwhile.
    const refresh = () => { tick(); setSlotsAttempt(value => value + 1); };
    const timer = window.setInterval(tick, 30_000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);

  function continueBooking() {
    if (!canContinue || !isFutureSlot(selection.date, selection.time)) {
      setNow(new Date());
      setError('Vui lòng chọn ngày và khung giờ còn trống trong tương lai.');
      return;
    }
    window.location.assign(bookingHref('/dat-lich/xac-nhan', selection));
  }

  if (services.status !== 'ready' || !service) {
    const failed = services.status === 'error' || (services.status === 'ready' && !services.items.length);
    return <BookingLayout kind="select" title="Đặt lịch hẹn" mobileTitle="Đặt lịch hẹn" subtitle="Chọn thời gian dành riêng cho sự thư thái của bạn." currentStep={1}>
      <Stack className="booking-result-card" role={failed ? 'alert' : 'status'}>
        <Text as="p">{services.status === 'error' ? 'Chưa tải được danh sách dịch vụ. Vui lòng kiểm tra kết nối rồi thử lại.'
          : failed ? 'Hiện chưa có dịch vụ nào nhận đặt lịch.' : 'Đang tải dịch vụ…'}</Text>
        {services.status === 'error' && <Button className="spa-button" label="Thử lại" onClick={() => setServicesAttempt(value => value + 1)} />}
      </Stack>
    </BookingLayout>;
  }

  return <BookingLayout kind="select" title="Đặt lịch hẹn" mobileTitle="Đặt lịch hẹn" subtitle="Chọn thời gian dành riêng cho sự thư thái của bạn." currentStep={editingService ? 1 : 2}>
    <section className="booking-selected-service" aria-label="Dịch vụ đã chọn">
      <img className="booking-service-thumbnail" src={serviceImage(service)} alt="" width="112" height="88" />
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
          {services.items.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
    </section>
    <Stack className="booking-pickers">
      <section className="booking-date-picker" aria-labelledby="booking-date-title">
        <Heading id="booking-date-title" level={2} className="booking-card-title">Chọn ngày</Heading>
        <Text as="p" className="booking-muted">Lịch hẹn theo giờ Việt Nam (GMT+7)</Text>
        <InternationalizationProvider locale="vi-VN">
          <Stack className="booking-calendar">
            <Calendar mode="single" value={selection.date as ISODateString} min={spaNow(now).date as ISODateString} weekStartsOn="mon" hasOutsideDays={false} onChange={value => {
              if (typeof value !== 'string') return;
              setSelection(previous => ({ ...previous, date: value }));
              setNow(new Date());
              setError('');
            }} />
          </Stack>
        </InternationalizationProvider>
        <Text as="p" className="booking-selected-date" aria-live="polite">{displayDate(selection.date, true)}</Text>
        <Text as="p" className="booking-muted">Ngày hôm nay có viền xanh. Ngày đã qua không thể chọn.</Text>
      </section>
      <section className="booking-time-picker" aria-labelledby="booking-time-title" aria-busy={slots.status === 'loading'}>
        <Heading id="booking-time-title" level={2} className="booking-card-title">Chọn khung giờ</Heading>
        <Text as="p" className="booking-time-caption">{displayDate(selection.date)} · {service.duration} phút / liệu trình</Text>
        <TimeSlotPicker times={times} status={slots.status} time={selection.time} onRetry={() => setSlotsAttempt(value => value + 1)} onSelect={time => {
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
