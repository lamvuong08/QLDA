import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Calendar } from '@astryxdesign/core/Calendar';
import type { ISODateString } from '@astryxdesign/core/Calendar';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import { BookingLayout } from '../layouts/BookingLayout';
import { services as legacyCatalog } from '../features/catalog/data';
import { BookingSummary } from '../features/booking/BookingSummary';
import { TimeSlotPicker } from '../features/booking/TimeSlotPicker';
import { bookingHref, displayDate, isDate, spaNow } from '../features/booking/model';
import { getAvailability, isFutureSlot, listBookingServices, resolveBookingService } from '../features/booking/availability';
import type { BookingService } from '../features/booking/availability';
import { apiRequest } from '../services/apiClient';

export function BookingPage() {
  const [params] = useState(() => new URLSearchParams(window.location.search));
  const [now, setNow] = useState(() => new Date());
  const [selection, setSelection] = useState(() => {
    const today = spaNow().date;
    const requestedDate = params.get('date') ?? '';
    return { serviceId: '', date: isDate(requestedDate) && requestedDate >= today ? requestedDate : today, time: params.get('time') ?? '' };
  });
  const [catalog, setCatalog] = useState<BookingService[] | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [editingService, setEditingService] = useState(false);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [slotAttempt, setSlotAttempt] = useState(0);
  const [availability, setAvailability] = useState<{ key: string; data?: Awaited<ReturnType<typeof getAvailability>> } | null>(null);
  const { serviceId, date } = selection;
  const today = spaNow(now).date;
  const requestKey = `${serviceId}/${date}/${slotAttempt}`;

  useEffect(() => {
    let active = true;
    const requestedService = params.get('service') ?? '';
    const legacyTitle = legacyCatalog.find(service => service.id === requestedService)?.title;
    listBookingServices(apiRequest).then(services => {
      if (!active) return;
      setCatalog(services);
      setSelection(previous => ({ ...previous, serviceId: resolveBookingService(services, requestedService, legacyTitle) }));
    }).catch(() => { if (active) setCatalogError(true); });
    return () => { active = false; };
  }, [params, catalogAttempt]);

  useEffect(() => {
    if (!serviceId || date < today) return;
    let active = true;
    getAvailability(apiRequest, serviceId, date).then(data => {
      if (!active) return;
      const currentTime = new Date();
      setAvailability({ key: requestKey, data });
      setSelection(previous => previous.date === date && previous.serviceId === serviceId
        && (!data.times.includes(previous.time) || !isFutureSlot(date, previous.time, currentTime))
        ? { ...previous, time: '' } : previous);
    }).catch(() => { if (active) setAvailability({ key: requestKey }); });
    return () => { active = false; };
  }, [serviceId, date, today, requestKey]);

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);

  const current = date >= today && availability?.key === requestKey ? availability : null;
  const times = current?.data?.times.filter(time => isFutureSlot(date, time, now)) ?? [];
  const selected = catalog?.find(item => item.id === serviceId);
  const service = selected && current?.data ? { ...selected, duration: current.data.duration, price: current.data.price } : selected;
  const canContinue = times.includes(selection.time);

  function continueBooking() {
    if (!canContinue || !isFutureSlot(date, selection.time, new Date())) {
      setNow(new Date());
      return;
    }
    window.location.assign(bookingHref('/dat-lich/xac-nhan', selection));
  }

  return <BookingLayout kind="select" title="Đặt lịch hẹn" mobileTitle="Đặt lịch hẹn" subtitle="Chọn thời gian dành riêng cho sự thư thái của bạn." currentStep={editingService ? 1 : 2}>
    {catalogError && <Text as="p" className="booking-error" role="alert">Không tải được danh sách dịch vụ. <button type="button" onClick={() => { setCatalogError(false); setCatalogAttempt(attempt => attempt + 1); }}>Thử lại</button></Text>}
    {!catalogError && !catalog && <Text as="p" role="status">Đang tải danh sách dịch vụ…</Text>}
    {catalog?.length === 0 && <Text as="p" role="status">Hiện chưa có dịch vụ để đặt lịch.</Text>}
    {catalog && catalog.length > 0 && <section className="booking-selected-service" aria-label="Dịch vụ đã chọn">
      {service?.image && <img className="booking-service-thumbnail" src={service.image} alt={service.alt} width="112" height="88" />}
      <Stack className="booking-service-copy">
        <Text className="booking-muted">Dịch vụ đã chọn</Text>
        <Heading level={2} className="booking-card-title">{service?.title ?? 'Chưa chọn dịch vụ'}</Heading>
        {service && <Text className="booking-service-meta"><Clock size={16} aria-hidden="true" />{service.duration} phút <b>·</b> {service.price}</Text>}
      </Stack>
      <label className="booking-service-field" htmlFor="booking-service">{service ? 'Thay đổi dịch vụ' : 'Chọn dịch vụ'}
        <select id="booking-service" value={serviceId} onFocus={() => setEditingService(true)} onBlur={() => setEditingService(false)} onChange={event => {
          setSelection(previous => ({ ...previous, serviceId: event.target.value, time: '' }));
          setSlotAttempt(attempt => attempt + 1);
        }}>
          {!service && <option value="" disabled>Chọn một dịch vụ</option>}
          {catalog.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
    </section>}
    <Stack className="booking-pickers">
      <section className="booking-date-picker" aria-labelledby="booking-date-title">
        <Heading id="booking-date-title" level={2} className="booking-card-title">Chọn ngày</Heading>
        <Text as="p" className="booking-muted">Lịch hẹn theo giờ Việt Nam (GMT+7)</Text>
        <InternationalizationProvider locale="vi-VN">
          <Stack className="booking-calendar">
            <Calendar mode="single" value={date as ISODateString} min={today as ISODateString} weekStartsOn="mon" hasOutsideDays={false} onChange={value => {
              if (typeof value !== 'string' || !isDate(value) || value < today || value === date) return;
              setSelection(previous => ({ ...previous, date: value, time: '' }));
              setSlotAttempt(attempt => attempt + 1);
              setNow(new Date());
            }} />
          </Stack>
        </InternationalizationProvider>
        <Text as="p" className="booking-selected-date" aria-live="polite">{displayDate(date, true)}</Text>
        <Text as="p" className="booking-muted">Ngày hôm nay có viền xanh. Ngày đã qua không thể chọn.</Text>
      </section>
      <section className="booking-time-picker" aria-labelledby="booking-time-title">
        <Heading id="booking-time-title" level={2} className="booking-card-title">Chọn khung giờ</Heading>
        <Text as="p" className="booking-time-caption">{displayDate(date)}{service && ` · ${service.duration} phút`}</Text>
        {service && date < today && <Text as="p" role="status">Ngày đã qua. Vui lòng chọn ngày khác.</Text>}
        {service && date >= today && !current && <Text as="p" role="status">Đang tải khung giờ trống…</Text>}
        {current && !current.data && <Text as="p" className="booking-error" role="alert">Không tải được khung giờ trống. <button type="button" onClick={() => setSlotAttempt(attempt => attempt + 1)}>Thử lại</button></Text>}
        {current?.data && times.length === 0 && <Text as="p" role="status">Không có khung giờ khả dụng cho ngày này. Vui lòng chọn ngày khác.</Text>}
        {times.length > 0 && <>
          <TimeSlotPicker times={times} time={selection.time} onSelect={time => {
            const currentTime = new Date();
            if (isFutureSlot(date, time, currentTime)) setSelection(previous => ({ ...previous, time }));
            setNow(currentTime);
          }} />
          <Text as="p" className="booking-muted">Khung giờ khả dụng tại thời điểm kiểm tra và có thể thay đổi trước khi đặt.</Text>
        </>}
      </section>
    </Stack>
    {service && <BookingSummary service={service} selection={selection} canContinue={canContinue} onContinue={continueBooking} />}
  </BookingLayout>;
}
