import { useCallback } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { CustomerHeader } from '../components/CustomerHeader';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { navigateCustomer } from '../features/chatbot/customerNavigation';
import { packageLoadError } from '../features/packages/PackageListStatus';
import { packageBookingHref, packagePrice, packageUsageSummary, packageValidityLabel } from '../features/packages/packagePresentation';
import { isPublicPackageId, publicPackagesApi } from '../features/packages/packages.api';
import { TreatmentPackageImage } from '../features/packages/TreatmentPackageImage';
import { usePackageResource } from '../features/packages/usePackageResource';
import { ApiError } from '../services/apiClient';

export function TreatmentPackageDetailPage({ id }: { id: string }) {
  const { dialogRef, message, showUpcoming, book } = useFeatureNotice();
  const validId = isPublicPackageId(id);
  const load = useCallback((signal: AbortSignal) => publicPackagesApi.detail(id, signal), [id]);
  const { state, retry } = usePackageResource(validId ? load : null);
  const item = state.status === 'ready' ? state.data : null;
  const missing = !validId || (state.status === 'error' && state.error instanceof ApiError && state.error.status === 404);
  const serviceBooking = item ? packageBookingHref(item) : undefined;
  const bookService = serviceBooking ? () => navigateCustomer(serviceBooking) : book;

  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout pageClassName="treatment-packages-page treatment-package-detail-page" footer={{ onBook: bookService, bookingHref: serviceBooking }}>
        <CustomerHeader activePage="packages" onUnavailable={showUpcoming} onBook={bookService} />
        <main id="main-content" className="treatment-packages-main">
          {item ? (
            <>
              <Stack className="treatment-packages-heading">
                <Heading level={1} className="treatment-packages-page-title"><span className="package-desktop-copy">{item.name}</span><span className="package-mobile-copy">Chi tiết gói liệu trình</span></Heading>
                <nav className="treatment-packages-subtitle package-desktop-copy" aria-label="Đường dẫn trang"><a href="/goi-lieu-trinh">Gói liệu trình</a> / {item.name}</nav>
                <Text as="p" className="treatment-packages-subtitle package-mobile-copy">{item.name}</Text>
              </Stack>
              <Stack className="treatment-package-detail-grid">
                <Stack className="treatment-package-overview">
                  <TreatmentPackageImage item={item} detail />
                  <Heading level={2} className="treatment-package-name package-desktop-copy">{item.name.toLocaleUpperCase('vi')}</Heading>
                  <Text as="p" className="treatment-package-summary">{item.serviceName}</Text>
                  {item.description && <Text as="p" className="treatment-package-usage-copy">{item.description}</Text>}
                  <Text as="p" className="treatment-package-per-session package-desktop-copy">Thời lượng {item.minutesPerSession} phút / buổi</Text>
                  <Text className="treatment-package-badge"><span className="package-desktop-copy">{item.sessions} buổi</span><span className="package-mobile-copy">{item.sessions} buổi · {item.minutesPerSession} phút</span></Text>
                  <Text as="p" className="treatment-package-detail-price">{packagePrice(item)}</Text>
                  {item.policy && <Text as="p" className="treatment-package-usage-copy">{item.policy}</Text>}
                  <Text as="p" className="treatment-package-mobile-usage package-mobile-copy">{packageValidityLabel(item)} Gói liệu trình được tư vấn và bán tại quầy.</Text>
                  <Button className="spa-button package-mobile-copy" label="Đặt lịch" variant="primary" href={serviceBooking} />
                </Stack>
                <section className="treatment-package-usage package-desktop-copy" aria-labelledby="package-usage-title">
                  <Heading level={2} id="package-usage-title" className="treatment-package-usage-title">Thông tin sử dụng</Heading>
                  <Text as="p" className="treatment-package-usage-summary">{packageUsageSummary(item)}</Text>
                  {item.validityDays === null && <Text as="p" className="treatment-package-usage-copy">{packageValidityLabel(item)}</Text>}
                  <Text as="p" className="treatment-package-payment-note">Gói liệu trình được tư vấn và bán tại quầy.</Text>
                  <Button className="spa-button" label="Đặt lịch" variant="primary" href={serviceBooking} />
                </section>
              </Stack>
            </>
          ) : (
            <Stack className="treatment-package-not-found">
              <Heading level={1} className="treatment-packages-page-title">Chi tiết gói liệu trình</Heading>
              {missing ? <Text as="p" role="status">Gói liệu trình không tồn tại hoặc hiện không còn khả dụng.</Text>
                : state.status === 'error' ? <>
                  <Text as="p" role="alert">{packageLoadError(state.error, 'chi tiết gói liệu trình')}</Text>
                  <Button className="spa-button" label="Thử lại" onClick={retry} />
                </> : <Text as="p" role="status">Đang tải chi tiết gói liệu trình…</Text>}
              <Button className="spa-button" label="Quay lại danh sách gói" variant="primary" href="/goi-lieu-trinh" />
            </Stack>
          )}
        </main>
      </CustomerLayout>
      <FeatureNotice dialogRef={dialogRef} message={message} />
    </>
  );
}
