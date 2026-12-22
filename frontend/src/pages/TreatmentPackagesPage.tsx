import { useCallback, useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { CustomerHeader } from '../components/CustomerHeader';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { Button } from '@astryxdesign/core/Button';
import { TreatmentPackageCard } from '../features/packages/TreatmentPackageCard';
import { PackageListStatus } from '../features/packages/PackageListStatus';
import { publicPackagesApi } from '../features/packages/packages.api';
import { usePackageResource } from '../features/packages/usePackageResource';

export function TreatmentPackagesPage() {
  const { dialogRef, message, showUpcoming, book } = useFeatureNotice();
  const [page, setPage] = useState(1);
  const load = useCallback((signal: AbortSignal) => publicPackagesApi.list(page, 12, signal), [page]);
  const { state, retry } = usePackageResource(load);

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
          <PackageListStatus state={state} retry={retry} />
          {state.status === 'ready' && <>
            {state.data.items.length > 0 && <Stack className="treatment-packages-grid">
              {state.data.items.map(item => <TreatmentPackageCard key={item.id} item={item} />)}
            </Stack>}
            {(page > 1 || state.data.totalPages > 1) && <Stack as="nav" direction="horizontal" align="center"
              wrap="wrap" gap={3} aria-label="Trang gói liệu trình">
              <Button className="spa-button" label="Trang trước" isDisabled={page <= 1} onClick={() => setPage(page - 1)} />
              <Text as="p" role="status">Trang {page} / {Math.max(page, state.data.totalPages)}</Text>
              <Button className="spa-button" label="Trang sau" isDisabled={page >= state.data.totalPages} onClick={() => setPage(page + 1)} />
            </Stack>}
          </>}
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
