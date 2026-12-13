import { useEffect, useRef, useState } from 'react';
import type { FocusEvent, FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { BookingLayout } from '../layouts/BookingLayout';
import { services } from '../features/catalog/data';
import { useAuth } from '../context/AuthContext';
import { AccountField } from '../features/auth/AccountField';
import { focusFirstError } from '../features/auth/focusFirstError';
import { validateProfile } from '../features/auth/validation';
import type { FormErrors, ProfileValues } from '../features/auth/validation';
import { BookingDetailCard } from '../features/booking/BookingDetailCard';
import { clearContactDraft, readContactDraft, saveContactDraft } from '../features/booking/contactDraft';
import { bookingHref, parseSelection, saveReceipt, slotState } from '../features/booking/model';

import { getAvailability, getBookingService, isFutureSlot } from '../features/booking/availability';
import type { BookingService } from '../features/booking/availability';
import type { BookingSelection } from '../features/booking/model';
import { apiRequest } from '../services/apiClient';

const serviceIds = services.map(item => item.id);

export function BookingConfirmationPage() {
  const params = new URLSearchParams(window.location.search);
  const serviceId = params.get('service') ?? '';
  if (!/^[1-9]\d*$/.test(serviceId)) return <DemoBookingConfirmationPage />;
  return <BookingPreview serviceId={serviceId} date={params.get('date') ?? ''} time={params.get('time') ?? ''} />;
}

function BookingPreview({ serviceId, date, time }: BookingSelection) {
  const [preview, setPreview] = useState<{ service?: BookingService; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    if (!isFutureSlot(date, time, new Date())) return;
    Promise.all([getBookingService(apiRequest, serviceId), getAvailability(apiRequest, serviceId, date)]).then(([service, availability]) => {
      if (!active) return;
      if (!availability.times.includes(time) || !isFutureSlot(date, time, new Date())) {
        setPreview({ message: 'Khung giờ vừa chọn hiện không khả dụng. Vui lòng chọn giờ khác.' });
        return;
      }
      setPreview({
        service: { ...service, price: availability.price, duration: availability.duration },
        message: 'Đây là bản xem trước. Lịch hẹn chưa được tạo và khung giờ chưa được giữ.',
      });
    }).catch(() => { if (active) setPreview({ message: 'Không tải được thông tin lịch hẹn. Vui lòng quay lại và thử lại.' }); });
    return () => { active = false; };
  }, [serviceId, date, time]);

  const selection = { serviceId, date, time };
  const message = preview?.message ?? (isFutureSlot(date, time, new Date()) ? 'Đang kiểm tra khung giờ…' : 'Ngày hoặc khung giờ đã chọn không hợp lệ.');
  const back = <Button className="booking-confirm-back" variant="secondary" label="Quay lại chọn ngày và giờ" href={bookingHref('/dat-lich', selection)} />;
  return <BookingLayout kind="confirm" title="Xem trước lịch hẹn" subtitle="Kiểm tra dịch vụ, ngày và khung giờ đã chọn.">
    {preview?.service ? <BookingDetailCard service={preview.service} selection={selection}>
      <Text as="p" className="booking-muted">{message}</Text>
      {back}
    </BookingDetailCard> : <Stack className="booking-result-card"><Text as="p" role="status">{message}</Text>{back}</Stack>}
  </BookingLayout>;
}

function DemoBookingConfirmationPage() {
  const [selection] = useState(() => parseSelection(new URLSearchParams(window.location.search), serviceIds));
  const { user } = useAuth();
  const contactEdited = useRef(false);
  const profile = user?.role === 'CUSTOMER' ? { fullName: user.ho_ten, email: user.email, phone: user.sdt ?? '' } : null;
  const [contact, setContact] = useState<ProfileValues>(() => {
    try {
      const draft = readContactDraft(window.sessionStorage);
      if (draft) { contactEdited.current = true; return draft; }
    } catch { /* A blocked storage getter must not prevent the form from opening. */ }
    return profile ? { ...profile } : { fullName: '', email: '', phone: '' };
  });
  useEffect(() => {
    if (user?.role === 'CUSTOMER' && !contactEdited.current) setContact({ fullName: user.ho_ten, email: user.email, phone: user.sdt ?? '' });
  }, [user]);
  const [errors, setErrors] = useState<FormErrors<ProfileValues>>({});
  const [failure, setFailure] = useState('');
  const [simulateConflict, setSimulateConflict] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const submitted = useRef(false);
  const service = services.find(item => item.id === selection?.serviceId);
  const showDemoControls = import.meta.env.DEV && new URLSearchParams(window.location.search).get('demoControls') === '1';
  const slotAvailable = Boolean(selection && slotState(selection.date, selection.time, now) === 'available');
  const canSubmit = slotAvailable && Object.keys(validateProfile(contact)).length === 0;

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);

  function change(name: keyof ProfileValues, value: string) {
    contactEdited.current = true;
    const next = { ...contact, [name]: value };
    setContact(next);
    setErrors(previous => ({ ...previous, [name]: previous[name] ? validateProfile(next)[name] : undefined }));
    setFailure('');
    // Keep edits across native links and browser Back without putting contact data in URLs.
    try { saveContactDraft(window.sessionStorage, next); } catch { /* State still works; back() reports a failed save before navigating. */ }
  }

  function blur(event: FocusEvent<HTMLFormElement>) {
    const name = event.target instanceof HTMLInputElement ? event.target.name : '';
    if (name !== 'fullName' && name !== 'email' && name !== 'phone') return;
    setErrors(previous => ({ ...previous, [name]: validateProfile(contact)[name] }));
  }

  function back() {
    if (!selection) return;
    try {
      saveContactDraft(window.sessionStorage, contact);
      window.location.assign(bookingHref('/dat-lich', selection));
    } catch {
      setFailure('Không thể giữ thông tin liên hệ trong tab này. Vui lòng cho phép lưu trữ trong trình duyệt rồi thử lại.');
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current || !selection) return;
    const validation = validateProfile(contact);
    setErrors(validation);
    if (Object.keys(validation).length) { focusFirstError(event.currentTarget, validation); return; }
    if (!parseSelection(new URLSearchParams(window.location.search), serviceIds)) {
      setNow(new Date());
      setFailure('Khung giờ đã qua. Vui lòng quay lại chọn ngày và giờ khác.');
      return;
    }
    if (showDemoControls && simulateConflict) {
      try { saveContactDraft(window.sessionStorage, contact); } catch { /* The demo conflict page does not require storage. */ }
      window.location.assign(bookingHref('/dat-lich/khung-gio-da-kin', selection));
      return;
    }
    try {
      submitted.current = true;
      saveReceipt(window.sessionStorage, selection, `LH-DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`);
      clearContactDraft(window.sessionStorage);
      window.location.replace('/dat-lich/thanh-cong');
    } catch {
      submitted.current = false;
      setFailure('Không thể lưu kết quả minh họa trong tab này. Vui lòng kiểm tra quyền lưu trữ của trình duyệt và thử lại.');
    }
  }

  return <BookingLayout kind="confirm" title="Xác nhận đặt lịch" subtitle="Đây là luồng minh họa. Thao tác ở trang này không tạo lịch hẹn.">
    {selection && service ? <>
      <Stack className="booking-confirm-grid">
        <form id="booking-contact-form" className="booking-contact-card" aria-labelledby="booking-contact-title" onSubmit={submit} onBlur={blur} noValidate>
          <Heading level={2} id="booking-contact-title" className="booking-contact-title">Thông tin liên hệ</Heading>
          <Text as="p" className="booking-muted">Vui lòng kiểm tra thông tin liên hệ của bạn.</Text>
          <Text as="p" className="booking-required-note">Tất cả các trường bên dưới đều bắt buộc.</Text>
          <AccountField id="booking-name" name="fullName" label="Họ và tên" value={contact.fullName} placeholder="Nguyễn An" autoComplete="name" error={errors.fullName} onChange={value => change('fullName', value)} />
          <AccountField id="booking-email" name="email" label="Email" type="email" value={contact.email} placeholder="an@example.com" autoComplete="email" error={errors.email} onChange={value => change('email', value)} />
          <AccountField id="booking-phone" name="phone" label="Số điện thoại" type="tel" value={contact.phone} placeholder="0912 345 678" autoComplete="tel" error={errors.phone} onChange={value => change('phone', value)} />
          {Object.values(errors).some(Boolean) && <Text as="p" className="booking-error" role="alert">Vui lòng kiểm tra các trường thông tin được đánh dấu.</Text>}
        </form>
        <BookingDetailCard service={service} selection={selection}>
          <Stack className="booking-confirm-actions">
            <Button className="spa-button booking-confirm-submit" label="Xác nhận minh họa" type="submit" form="booking-contact-form" isDisabled={!canSubmit} />
            <Button className="booking-confirm-back" variant="secondary" icon={<ArrowLeft size={18} aria-hidden="true" />} label="Quay lại chọn ngày và giờ" onClick={back} />
            {!slotAvailable ? <Text as="p" className="booking-error" role="status">Khung giờ đã qua. Vui lòng quay lại chọn lịch khác.</Text>
              : !canSubmit && <Text as="p" className="booking-muted">Điền đầy đủ thông tin liên hệ hợp lệ để xác nhận.</Text>}
            {failure && <Text as="p" className="booking-error" role="alert">{failure}</Text>}
          </Stack>
        </BookingDetailCard>
      </Stack>
      {showDemoControls && <details className="booking-demo-controls">
        <summary>Công cụ kiểm thử giao diện</summary>
        <label className="booking-demo-option"><input type="checkbox" checked={simulateConflict} onChange={event => setSimulateConflict(event.target.checked)} />Minh họa trường hợp khung giờ vừa hết chỗ</label>
      </details>}
    </> : <Stack className="booking-result-card">
      <Heading level={2} className="booking-card-title">Chưa có lịch hẹn hợp lệ để xác nhận</Heading>
      <Text>Vui lòng chọn dịch vụ, ngày và khung giờ còn trống trước.</Text>
      <Button className="spa-button" label="Chọn lịch hẹn" href="/dat-lich" />
    </Stack>}
  </BookingLayout>;
}
