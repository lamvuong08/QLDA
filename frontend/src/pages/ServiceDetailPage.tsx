import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { ArrowLeft, Clock3 } from 'lucide-react';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { CustomerHeader } from '../components/CustomerHeader';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import type { SpaService } from '../features/catalog/data';

export function ServiceDetailPage({ service }: { service?: SpaService }) {
  const { dialogRef, message, showUpcoming, book } = useFeatureNotice();

  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout pageClassName="catalog-page service-detail-page" footer={{ onBook: book }}>
        <CustomerHeader activePage="services" onUnavailable={showUpcoming} onBook={book} />
        <main id="main-content" className="catalog-main">
          {service ? (
            <>
              <Stack className="catalog-heading">
                <Text as="p" className="catalog-eyebrow">AN MỘC SPA · DỊCH VỤ</Text>
                <Heading level={1} className="catalog-title">{service.title}</Heading>
                <nav className="catalog-breadcrumb" aria-label="Đường dẫn trang"><a href="/dich-vu"><Icon icon={ArrowLeft} size="sm" />Trở về danh sách dịch vụ</a></nav>
              </Stack>
              <Stack className="catalog-detail-grid">
                <img className="catalog-detail-image" src={service.image} alt={service.alt} width="699" height="490" />
                <Stack className="catalog-detail-card">
                  <Text as="p" className="catalog-detail-price">{service.price}</Text>
                  <Stack className="catalog-detail-meta" direction="horizontal" wrap="wrap" gap={3}>
                    <Text className="catalog-card-category">{service.categoryLabel}</Text>
                    <Text className="catalog-card-duration"><Icon icon={Clock3} size="sm" />{service.duration} phút</Text>
                  </Stack>
                  <Heading level={2} className="catalog-detail-section-title">Thông tin dịch vụ</Heading>
                  <Text as="p" className="catalog-detail-summary">{service.summary}</Text>
                  {service.includes && <Text as="p" className="catalog-detail-includes">{service.includes}</Text>}
                  <Text as="p" className="catalog-detail-policy">Chính sách hủy: xem điều kiện trước khi xác nhận.</Text>
                  <Button className="spa-button" label="Đặt lịch dịch vụ" variant="primary" href={`/dat-lich?service=${service.id}`} />
                </Stack>
              </Stack>
            </>
          ) : (
            <Stack className="catalog-empty">
              <Heading level={1} className="catalog-title">Không tìm thấy dịch vụ</Heading>
              <Text as="p" className="body-copy">Dịch vụ này không có trong danh mục hiện tại.</Text>
              <Button className="spa-button" label="Xem danh mục dịch vụ" variant="primary" href="/dich-vu" />
            </Stack>
          )}
        </main>
      </CustomerLayout>
      <FeatureNotice dialogRef={dialogRef} message={message} />
    </>
  );
}
