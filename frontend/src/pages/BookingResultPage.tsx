import { useEffect, useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { BookingLayout } from '../layouts/BookingLayout';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/apiClient';
import { getAppointment, getAvailableSlots } from '../features/booking/booking.api';
import type { Appointment } from '../features/booking/booking.api';
import { bookingHref, displayDate, futureTimes, parseSelection } from '../features/booking/model';

/** /dat-lich/thanh-cong?id=<appointment id>: re-reads the appointment from the API (owner only). */
export function BookingSuccessPage() {
  const [id] = useState(() => new URLSearchParams(window.location.search).get('id') ?? '');
  const { status: authStatus, unauthorized } = useAuth();
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (authStatus === 'loading') return;
    if (authStatus === 'anonymous') { window.location.replace('/dang-nhap'); return; }
    let active = true;
    setState('loading');
    getAppointment(id).then(value => { if (active) { setAppointment(value); setState('ready'); } }).catch(error => {
      if (!active) return;
      if (error instanceof ApiError && error.status === 401) { unauthorized(); return; }
      setState(error instanceof ApiError && (error.status === 404 || error.status === 403) ? 'missing' : 'error');
    });
    return () => { active = false; };
  }, [id, authStatus, attempt, unauthorized]);

  const ready = state === 'ready' && appointment;
  return <BookingLayout kind="success" title={ready ? 'Đặt lịch thành công' : 'Kết quả đặt lịch'} subtitle={ready ? `Mã lịch hẹn ${appointment.code}` : 'Thông tin lịch hẹn của bạn.'}>
    <Stack className="booking-result-card">
      {ready ? <>
        <Text className="booking-status-badge">Đã đặt lịch</Text>
        <Heading level={2} className="booking-success-title">Hẹn gặp bạn tại An Mộc!</Heading>
        <Text className="booking-result-description">{appointment.serviceName} · {displayDate(appointment.date)} · {appointment.time} – {appointment.endTime}</Text>
        <dl className="booking-contact-summary">
          <dt>Kỹ thuật viên</dt><dd>{appointment.staffName}</dd>
          <dt>Chi phí dự kiến</dt><dd>{appointment.price} · thanh toán tại spa</dd>
        </dl>
        <Text as="p" className="booking-muted">Email xác nhận và nhắc lịch sẽ được gửi theo thông tin tài khoản của bạn.</Text>
        <Button className="spa-button" label="Xem lịch của tôi" href="/lich-hen" />
        <a className="booking-back" href="/dat-lich">Đặt thêm lịch khác</a>
      </> : state === 'loading' ? <Text as="p" role="status">Đang tải thông tin lịch hẹn…</Text>
        : state === 'missing' ? <>
          <Text as="p">Không tìm thấy lịch hẹn này trong tài khoản của bạn.</Text>
          <Button className="spa-button" label="Chọn lịch hẹn" href="/dat-lich" />
        </> : <>
          <Text as="p" role="alert">Lịch hẹn đã được ghi nhận nhưng chưa tải được chi tiết. Vui lòng thử lại.</Text>
          <Button className="spa-button" label="Thử lại" onClick={() => setAttempt(value => value + 1)} />
        </>}
    </Stack>
  </BookingLayout>;
}

/** Reached after 409 SLOT_UNAVAILABLE: no appointment was created; suggest other free times for the same day. */
export function BookingConflictPage() {
  const [selection] = useState(() => parseSelection(new URLSearchParams(window.location.search)));
  const [alternatives, setAlternatives] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!selection) return;
    let active = true;
    getAvailableSlots(selection.serviceId, selection.date)
      .then(result => { if (active) setAlternatives(futureTimes(selection.date, result.times).filter(time => time !== selection.time).slice(0, 3)); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [selection]);

  return <BookingLayout kind="conflict" title="Khung giờ không còn trống" mobileTitle="Khung giờ đã kín" subtitle="Hệ thống kiểm tra lại trước khi tạo lịch hẹn." mobileSubtitle="Chưa tạo lịch mới.">
    <Stack className="booking-result-card">
      <Heading level={2} className="booking-conflict-title">{selection ? `Không thể đặt lịch ${selection.time}` : 'Chưa có khung giờ để kiểm tra'}</Heading>
      <Text as="p" className="booking-conflict-message">{selection ? 'Khung giờ này không còn khả dụng. Vui lòng chọn giờ khác.' : 'Vui lòng quay lại chọn dịch vụ, ngày và giờ.'}</Text>
      {selection && <>
        <Heading level={3} className="booking-card-title">Khung giờ thay thế</Heading>
        {failed ? <Text as="p" role="alert">Chưa tải được khung giờ thay thế. Quay lại trang đặt lịch để thử lại.</Text>
          : alternatives === null ? <Text as="p" className="booking-muted" role="status">Đang tìm khung giờ còn trống…</Text>
          : alternatives.length ? <Stack className="booking-alternatives">
            {alternatives.map(time => <a className="booking-status-badge" key={time} href={bookingHref('/dat-lich', { ...selection, time })}>{time} · Còn trống</a>)}
          </Stack> : <Text as="p" className="booking-muted">Ngày {displayDate(selection.date)} không còn khung giờ trống. Vui lòng chọn ngày khác.</Text>}
      </>}
      <Button className="spa-button" label="Chọn khung giờ khác" href={selection ? bookingHref('/dat-lich', { ...selection, time: alternatives?.[0] ?? '' }) : '/dat-lich'} />
    </Stack>
  </BookingLayout>;
}
