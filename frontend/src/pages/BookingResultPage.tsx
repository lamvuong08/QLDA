import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { BookingLayout } from '../layouts/BookingLayout';
import { services } from '../features/catalog/data';
import { availableSlots, bookingHref, displayDate, parseSelection, readReceipt } from '../features/booking/model';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';

export function BookingSuccessPage() {
  const [receipt] = useState(() => {
    try { return readReceipt(window.sessionStorage, services.map(item => item.id)); } catch { return null; }
  });
  const notice = useFeatureNotice();
  const service = services.find(item => item.id === receipt?.serviceId);
  return <BookingLayout kind="success" title={receipt ? 'Đặt lịch thành công' : 'Chưa có kết quả đặt lịch'} subtitle={receipt ? `Mã lịch hẹn minh họa ${receipt.id}` : 'Vui lòng chọn và xác nhận một lịch minh họa trước.'}>
    <Stack className="booking-result-card">
      {receipt && service ? <>
        <Text className="booking-status-badge">Đã đặt lịch · Minh họa</Text>
        <Heading level={2} className="booking-success-title">Hẹn gặp bạn tại An Mộc!</Heading>
        <Text className="booking-result-description">{service.title} · {displayDate(receipt.date)} · {receipt.time}</Text>
        <Text as="p" className="booking-muted">Thông báo nhắc lịch chưa được gửi trong bản minh họa.</Text>
        <Button className="spa-button" label="Xem lịch của tôi" onClick={() => notice.showUpcoming('Trang lịch hẹn của tôi')} />
        <a className="booking-back" href="/dat-lich">Chọn lịch khác</a>
      </> : <Button className="spa-button" label="Chọn lịch hẹn" href="/dat-lich" />}
    </Stack>
    <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
  </BookingLayout>;
}

export function BookingConflictPage() {
  const [selection] = useState(() => parseSelection(new URLSearchParams(window.location.search), services.map(item => item.id)));
  const alternatives = selection ? availableSlots(selection.date).filter(time => time !== selection.time).slice(0, 3) : [];
  return <BookingLayout kind="conflict" title="Khung giờ không còn trống" mobileTitle="Khung giờ đã kín" subtitle="Hệ thống kiểm tra lại trước khi tạo lịch hẹn." mobileSubtitle="Chưa tạo lịch mới.">
    <Stack className="booking-result-card">
      <Heading level={2} className="booking-conflict-title">{selection ? `Không thể đặt lịch ${selection.time}` : 'Chưa có khung giờ để kiểm tra'}</Heading>
      <Text as="p" className="booking-conflict-message">{selection ? 'Minh họa: khung giờ này vừa được khách khác đặt. Chưa có lịch mới được tạo.' : 'Vui lòng quay lại chọn dịch vụ, ngày và giờ.'}</Text>
      {selection && <>
        <Heading level={3} className="booking-card-title">Khung giờ thay thế</Heading>
        <Stack className="booking-alternatives">
          {alternatives.map(time => <a className="booking-status-badge" key={time} href={bookingHref('/dat-lich', { ...selection, time })}>{time} · Còn trống</a>)}
        </Stack>
      </>}
      <Button className="spa-button" label="Chọn khung giờ khác" href={selection ? bookingHref('/dat-lich', { ...selection, time: alternatives[0] ?? '' }) : '/dat-lich'} />
    </Stack>
  </BookingLayout>;
}
