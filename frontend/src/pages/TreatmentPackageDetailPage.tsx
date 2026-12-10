import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { CustomerHeader } from '../components/CustomerHeader';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import type { TreatmentPackage } from '../features/packages/data';
import { packageUsageSummary, packageValidityLabel } from '../features/packages/packagePresentation';

export function TreatmentPackageDetailPage({ item }: { item?: TreatmentPackage }) {
  const { dialogRef, message, showUpcoming, book } = useFeatureNotice();
  const purchase = () => showUpcoming('Chức năng mua gói và thanh toán mô phỏng');

  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout pageClassName="treatment-packages-page treatment-package-detail-page" footer={{ onBook: book }}>
        <CustomerHeader activePage="packages" onUnavailable={showUpcoming} onBook={book} />
        <main id="main-content" className="treatment-packages-main">
          {item ? (
            <>
              <Stack className="treatment-packages-heading">
                <Heading level={1} className="treatment-packages-page-title"><span className="package-desktop-copy">Gói {item.title}</span><span className="package-mobile-copy">Chi tiết gói liệu trình</span></Heading>
                <nav className="treatment-packages-subtitle package-desktop-copy" aria-label="Đường dẫn trang"><a href="/goi-lieu-trinh">Gói liệu trình</a> / {item.name}</nav>
                <Text as="p" className="treatment-packages-subtitle package-mobile-copy">{item.title}.</Text>
              </Stack>
              <Stack className="treatment-package-detail-grid">
                <Stack className="treatment-package-overview">
                  <img className="treatment-package-detail-image" src={item.image} alt={item.imageAlt} width="634" height="240" />
                  <Heading level={2} className="treatment-package-name package-desktop-copy">{item.name.toLocaleUpperCase('vi')}</Heading>
                  <Text as="p" className="treatment-package-summary package-desktop-copy">{item.sessions} buổi {item.serviceName}</Text>
                  <Text as="p" className="treatment-package-per-session package-desktop-copy">Thời lượng {item.minutesPerSession} phút / buổi</Text>
                  <Text className="treatment-package-badge"><span className="package-desktop-copy">{item.sessions} buổi</span><span className="package-mobile-copy">{item.sessions} buổi · {item.minutesPerSession} phút</span></Text>
                  <Text as="p" className="treatment-package-detail-price">{item.price}</Text>
                  <Text as="p" className="treatment-package-mobile-usage package-mobile-copy">{packageValidityLabel(item)} Đặt từng buổi theo khung giờ còn trống.</Text>
                  <Button className="spa-button package-mobile-copy" label="Mua gói liệu trình" variant="primary" onClick={purchase} />
                </Stack>
                <section className="treatment-package-usage package-desktop-copy" aria-labelledby="package-usage-title">
                  <Heading level={2} id="package-usage-title" className="treatment-package-usage-title">Thông tin sử dụng</Heading>
                  <Text as="p" className="treatment-package-usage-summary">{packageUsageSummary(item)}</Text>
                  {item.validityDays === null && <Text as="p" className="treatment-package-usage-copy">{packageValidityLabel(item)}</Text>}
                  <Text as="p" className="treatment-package-usage-copy">Đặt từng buổi theo khung giờ còn trống.</Text>
                  <Text as="p" className="treatment-package-payment-note">Thanh toán mô phỏng, không thu tiền thật.</Text>
                  <Button className="spa-button" label="Mua gói liệu trình" variant="primary" onClick={purchase} />
                </section>
              </Stack>
            </>
          ) : (
            <Stack className="treatment-package-not-found">
              <Heading level={1} className="treatment-packages-page-title">Không tìm thấy gói liệu trình</Heading>
              <Text as="p" className="treatment-package-usage-copy">Gói này không có trong danh sách hiện tại.</Text>
              <Button className="spa-button" label="Xem các gói liệu trình" variant="primary" href="/goi-lieu-trinh" />
            </Stack>
          )}
        </main>
      </CustomerLayout>
      <FeatureNotice dialogRef={dialogRef} message={message} />
    </>
  );
}
