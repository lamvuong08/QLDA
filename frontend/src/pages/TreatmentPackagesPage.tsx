import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { CustomerHeader } from '../components/CustomerHeader';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { treatmentPackages } from '../features/packages/data';
import { TreatmentPackageCard } from '../features/packages/TreatmentPackageCard';

export function TreatmentPackagesPage() {
  const { dialogRef, message, showUpcoming, book } = useFeatureNotice();

  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout pageClassName="treatment-packages-page" footer={{ onBook: book }}>
        <CustomerHeader activePage="packages" onUnavailable={showUpcoming} onBook={book} />
        <main id="main-content" className="treatment-packages-main">
          <Stack className="treatment-packages-heading">
            <Heading level={1} className="treatment-packages-page-title">Gói liệu trình</Heading>
            <Text as="p" className="treatment-packages-subtitle"><span className="package-desktop-copy">Tiết kiệm với các gói nhiều buổi, theo dõi số buổi dễ dàng.</span><span className="package-mobile-copy">Chọn gói nhiều buổi.</span></Text>
          </Stack>
          <Stack className="treatment-packages-grid">{treatmentPackages.map(item => <TreatmentPackageCard key={item.id} item={item} />)}</Stack>
          <section className="treatment-package-policy package-desktop-copy" aria-labelledby="package-policy-title">
            <Heading level={2} id="package-policy-title" className="treatment-package-policy-title">Chính sách gói</Heading>
            <Text as="p" className="treatment-package-policy-copy">Xem số buổi, thời hạn và điều kiện sử dụng của từng gói. Nhân viên tư vấn và bán gói tại quầy.</Text>
          </section>
        </main>
      </CustomerLayout>
      <FeatureNotice dialogRef={dialogRef} message={message} />
    </>
  );
}
