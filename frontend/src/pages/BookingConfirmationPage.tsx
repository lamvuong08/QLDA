import { navigateCustomer } from '../features/chatbot/customerNavigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { BookingLayout } from '../layouts/BookingLayout';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/apiClient';
import { BookingDetailCard } from '../features/booking/BookingDetailCard';
import { bookingErrorMessage, bookingKey, clearBookingKey, createAppointment, getBookableService } from '../features/booking/booking.api';
import type { BookingService } from '../features/booking/booking.api';
import { bookingHref, isFutureSlot, parseSelection } from '../features/booking/model';

const loginHref = () => '/dang-nhap?next=' + encodeURIComponent(window.location.pathname + window.location.search);

export function BookingConfirmationPage() {
  const [selection] = useState(() => parseSelection(new URLSearchParams(window.location.search)));
  const { status, user, unauthorized } = useAuth();
  const [service, setService] = useState<BookingService | null>(null);
  const [serviceState, setServiceState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [serviceAttempt, setServiceAttempt] = useState(0);
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const busy = useRef(false);
  const slotStillFuture = Boolean(selection && isFutureSlot(selection.date, selection.time, now));
  const isCustomer = status === 'authenticated' && user?.role === 'CUSTOMER';

  useEffect(() => {
    if (!selection) return;
    let active = true;
    setServiceState('loading');
    getBookableService(selection.serviceId).then(value => {
      if (active) { setService(value); setServiceState('ready'); }
    }).catch(error => {
      if (active) setServiceState(error instanceof ApiError && error.status === 404 ? 'missing' : 'error');
    });
    return () => { active = false; };
  }, [selection, serviceAttempt]);

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);

  async function confirm() {
    if (busy.current || !selection || !isCustomer) return;
    if (!isFutureSlot(selection.date, selection.time)) { setNow(new Date()); setFailure('Khung giờ đã qua. Vui lòng quay lại chọn ngày và giờ khác.'); return; }
    busy.current = true; setPending(true); setFailure('');
    // Same key for the same choice: retrying after a timeout cannot create a second appointment.
    const key = bookingKey(window.sessionStorage, selection);
    try {
      const appointment = await createAppointment(selection, key);
      clearBookingKey(window.sessionStorage);
      navigateCustomer(`/dat-lich/thanh-cong?id=${appointment.id}`, true);
      return;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) { unauthorized(); window.location.assign(loginHref()); return; }
      if (error instanceof ApiError && error.code === 'SLOT_UNAVAILABLE') {
        clearBookingKey(window.sessionStorage);
        navigateCustomer(bookingHref('/dat-lich/khung-gio-da-kin', selection));
        return;
      }
      // The key belongs to another request (e.g. an older tab); the next attempt must use a fresh one.
      if (error instanceof ApiError && error.code === 'IDEMPOTENCY_KEY_CONFLICT') clearBookingKey(window.sessionStorage);
      setFailure(bookingErrorMessage(error));
    } finally { busy.current = false; setPending(false); }
  }

  if (!selection) return <BookingLayout kind="confirm" title="Xác nhận đặt lịch" subtitle="Kiểm tra thông tin của bạn trước khi xác nhận lịch hẹn.">
    <Stack className="booking-result-card">
      <Heading level={2} className="booking-card-title">Chưa có lịch hẹn hợp lệ để xác nhận</Heading>
      <Text>Vui lòng chọn dịch vụ, ngày và khung giờ còn trống trước.</Text>
      <Button className="spa-button" label="Chọn lịch hẹn" href="/dat-lich" />
    </Stack>
  </BookingLayout>;

  return <BookingLayout kind="confirm" title="Xác nhận đặt lịch" subtitle="Kiểm tra thông tin của bạn trước khi xác nhận lịch hẹn.">
    {serviceState !== 'ready' || !service ? <Stack className="booking-result-card" role={serviceState === 'loading' ? 'status' : 'alert'}>
      <Text as="p">{serviceState === 'loading' ? 'Đang tải thông tin dịch vụ…' : serviceState === 'missing' ? 'Dịch vụ không còn được kinh doanh. Vui lòng chọn dịch vụ khác.' : 'Chưa tải được thông tin dịch vụ. Vui lòng kiểm tra kết nối rồi thử lại.'}</Text>
      {serviceState === 'error' && <Button className="spa-button" label="Thử lại" onClick={() => setServiceAttempt(value => value + 1)} />}
      {serviceState === 'missing' && <Button className="spa-button" label="Chọn dịch vụ khác" href="/dat-lich" />}
    </Stack> : <Stack className="booking-confirm-grid">
      <section className="booking-contact-card" aria-labelledby="booking-contact-title">
        <Heading level={2} id="booking-contact-title" className="booking-contact-title">Thông tin liên hệ</Heading>
        {status === 'loading' ? <Text as="p" className="booking-muted" role="status">Đang kiểm tra phiên đăng nhập…</Text>
          : status !== 'authenticated' || !user ? <>
            <Text as="p" className="booking-muted">Vui lòng đăng nhập bằng tài khoản khách hàng để đặt lịch. Lựa chọn ngày giờ của bạn được giữ lại sau khi đăng nhập.</Text>
            <Button className="spa-button" label="Đăng nhập để đặt lịch" href={loginHref()} />
            <a className="booking-back" href="/dang-ky">Chưa có tài khoản? Đăng ký</a>
          </> : !isCustomer ? <Text as="p" className="booking-error" role="alert">Tài khoản nhân viên hoặc quản trị không đặt lịch được. Vui lòng dùng tài khoản khách hàng.</Text>
          : <>
            <Text as="p" className="booking-muted">Spa sẽ liên hệ và gửi xác nhận theo thông tin tài khoản của bạn.</Text>
            <dl className="booking-contact-summary">
              <dt>Họ và tên</dt><dd>{user.ho_ten}</dd>
              <dt>Email</dt><dd>{user.email}</dd>
              <dt>Số điện thoại</dt><dd>{user.sdt || 'Chưa cập nhật'}</dd>
            </dl>
            <a className="booking-back" href="/ho-so">Cập nhật thông tin tại Hồ sơ của tôi</a>
          </>}
      </section>
      <BookingDetailCard service={service} selection={selection}>
        <Stack className="booking-confirm-actions">
          <Button className="spa-button booking-confirm-submit" label={pending ? 'Đang đặt lịch…' : 'Xác nhận đặt lịch'} isDisabled={!isCustomer || !slotStillFuture || pending} onClick={() => void confirm()} />
          <Button className="booking-confirm-back" variant="secondary" icon={<ArrowLeft size={18} aria-hidden="true" />} label="Quay lại chọn ngày và giờ" href={bookingHref('/dat-lich', selection)} />
          {!slotStillFuture && <Text as="p" className="booking-error" role="status">Khung giờ đã qua. Vui lòng quay lại chọn lịch khác.</Text>}
          {failure && <Text as="p" className="booking-error" role="alert">{failure}</Text>}
        </Stack>
      </BookingDetailCard>
    </Stack>}
  </BookingLayout>;
}
