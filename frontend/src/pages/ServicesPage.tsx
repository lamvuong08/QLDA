import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { SearchX } from 'lucide-react';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { CustomerHeader } from '../components/CustomerHeader';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { services } from '../features/catalog/data';
import type { ServiceCategory } from '../features/catalog/data';
import { emptyRanges, filterServices } from '../features/catalog/filterServices';
import { ServiceFilters } from '../features/catalog/ServiceFilters';
import { ServiceCard } from '../features/catalog/ServiceCard';

export function ServicesPage() {
  const { dialogRef, message, showUpcoming, book } = useFeatureNotice();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ServiceCategory>('all');
  const [ranges, setRanges] = useState(emptyRanges);
  const [resetVersion, setResetVersion] = useState(0);
  const results = filterServices(services, query, category, ranges);

  function resetFilters() {
    setQuery('');
    setCategory('all');
    setRanges(emptyRanges);
    setResetVersion(version => version + 1);
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout pageClassName="catalog-page" footer={{ onBook: book }}>
        <CustomerHeader activePage="services" onUnavailable={showUpcoming} onBook={book} />
        <main id="main-content" className="catalog-main">
          <Stack className="catalog-heading">
            <Text as="p" className="catalog-eyebrow">AN MỘC SPA · DỊCH VỤ</Text>
            <Heading level={1} className="catalog-title">Khám phá dịch vụ</Heading>
            <Text as="p" className="catalog-subtitle">Dành một khoảng thời gian cho chính mình. Khám phá trải nghiệm thư giãn phù hợp với bạn.</Text>
          </Stack>
          <ServiceFilters query={query} category={category} ranges={ranges} resetVersion={resetVersion} onQueryChange={setQuery} onCategoryChange={setCategory} onRangesChange={setRanges} onReset={resetFilters} />
          <Stack className="catalog-results-heading">
            <Text as="p" className="catalog-results-status" role="status" aria-live="polite">Tìm thấy {results.length} dịch vụ</Text>
            <Text as="p" className="catalog-data-note">Giá và thời lượng là dữ liệu minh họa.</Text>
          </Stack>
          {results.length > 0 ? (
            <Stack className="catalog-service-grid">{results.map(service => <ServiceCard key={service.id} service={service} />)}</Stack>
          ) : (
            <Stack className="catalog-empty">
              <Icon icon={SearchX} size="lg" className="catalog-empty-icon" />
              <Heading level={2} className="small-title">Không tìm thấy dịch vụ phù hợp</Heading>
              <Text as="p" className="body-copy">Thử từ khóa khác hoặc xóa bộ lọc để xem tất cả dịch vụ.</Text>
              <Button className="spa-button" label="Xóa bộ lọc" variant="primary" onClick={resetFilters} />
            </Stack>
          )}
        </main>
      </CustomerLayout>
      <FeatureNotice dialogRef={dialogRef} message={message} />
    </>
  );
}
