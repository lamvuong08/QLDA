import type { ReactNode } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { CustomerLayout } from './CustomerLayout';
import { CustomerHeader } from '../components/CustomerHeader';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { BookingStepper } from '../features/booking/BookingStepper';

export function BookingLayout({ kind, title, mobileTitle, subtitle, mobileSubtitle, currentStep, children }: {
  kind: 'select' | 'confirm' | 'success' | 'conflict'; title: string; mobileTitle?: string;
  subtitle: string; mobileSubtitle?: string; currentStep?: 1 | 2 | 3; children: ReactNode;
}) {
  const notice = useFeatureNotice();
  return <>
    <a className="skip-link" href="#main-content">Đến nội dung chính</a>
    <CustomerLayout pageClassName={`booking-page booking-${kind}-page`} footer={{ onBook: notice.book, bookingHref: '/dat-lich' }}>
      <CustomerHeader activePage="booking" onUnavailable={notice.showUpcoming} onBook={notice.book} />
      <main id="main-content" className="booking-main">
        <Stack className="booking-heading">
          <Heading level={1} className="booking-title"><Text className="booking-desktop-only">{title}</Text><Text className="booking-mobile-only">{mobileTitle ?? title}</Text></Heading>
          <Text as="p" className="booking-subtitle"><Text className="booking-desktop-only">{subtitle}</Text><Text className="booking-mobile-only">{mobileSubtitle ?? subtitle}</Text></Text>
        </Stack>
        {(kind === 'select' || kind === 'confirm') && <BookingStepper currentStep={currentStep ?? (kind === 'confirm' ? 3 : 2)} />}
        {children}
        <aside className="booking-demo-note" aria-label="Chế độ minh họa">
          <Text as="p">{kind === 'confirm' ? 'Bản xem trước · Lịch hẹn chỉ được mô phỏng, chưa được lưu vào hệ thống.' : 'Chế độ minh họa · Khung giờ và kết quả chỉ để xem thử. Chưa tạo lịch thật, chưa gửi email. Chỉ dùng thông tin thử nghiệm.'}</Text>
        </aside>
      </main>
    </CustomerLayout>
    <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
  </>;
}
