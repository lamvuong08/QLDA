import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { CustomerHeader } from '../components/CustomerHeader';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { CustomerLayout } from '../layouts/CustomerLayout';

export function NotFoundPage() {
  const { dialogRef, message, showUpcoming, book } = useFeatureNotice();
  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout showChatbot={false} pageClassName="catalog-page" footer={{ onBook: book }}>
        <CustomerHeader activePage="home" onUnavailable={showUpcoming} onBook={book} />
        <main id="main-content" className="catalog-main">
          <Stack className="catalog-empty">
            <Text as="p" className="catalog-eyebrow">404 · AN MỘC SPA</Text>
            <Heading level={1} className="catalog-title">Không tìm thấy trang</Heading>
            <Text as="p" className="body-copy">
              Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi.
            </Text>
            <Stack direction="horizontal" wrap="wrap" gap={3} justify="center">
              <Button className="spa-button" label="Về trang chủ" variant="primary" href="/" />
              <Button className="spa-button" label="Xem dịch vụ" variant="primary" href="/dich-vu" />
            </Stack>
          </Stack>
        </main>
      </CustomerLayout>
      <FeatureNotice dialogRef={dialogRef} message={message} />
    </>
  );
}
