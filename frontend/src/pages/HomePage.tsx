import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { SectionHeading } from '../components/SectionHeading';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { CustomerHeader } from '../components/CustomerHeader';
import { FeatureNotice } from '../components/FeatureNotice';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { HomeBookingProcessSection, HomeExperienceSection } from '../features/home/HomeWellnessSections';
import { faqs, highlights, homeImages } from '../features/home/content';
import { useServices } from '../features/catalog/useServices';
import { serviceImage } from '../features/booking/serviceImage';
import { PackageListStatus } from '../features/packages/PackageListStatus';
import { TreatmentPackageImage } from '../features/packages/TreatmentPackageImage';
import { packageDetailHref, packagePrice, packageUsageSummary } from '../features/packages/packagePresentation';
import { publicPackagesApi } from '../features/packages/packages.api';
import { usePackageResource } from '../features/packages/usePackageResource';

const loadHomePackages = (signal: AbortSignal) => publicPackagesApi.list(1, 3, signal);

// C01 / QLDA-10, Figma node 1:21.
export function HomePage() {
  const { dialogRef, message, showUpcoming, book } = useFeatureNotice();
  const { items: services, status, retry } = useServices();
  const { state: packages, retry: retryPackages } = usePackageResource(loadHomePackages);

  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout footer={{ onBook: book }}>
        <CustomerHeader activePage="home" onUnavailable={showUpcoming} onBook={book} />

        <main id="main-content" className="home-main">
          <section className="hero" aria-labelledby="hero-title">
            <Stack className="hero-backdrop">
              <img className="hero-background-image" src={homeImages.spaRoom} alt="" aria-hidden="true" />
              <Stack className="hero-glass">
                <Heading level={1} id="hero-title" className="hero-title">Một khoảng lặng<br />cho chính mình.</Heading>
                <Text as="p" className="hero-description">Dịch vụ thư giãn và chăm sóc sắc đẹp tại An Mộc Spa.</Text>
                <Button className="spa-button hero-button" label="Khám phá dịch vụ" href="/dich-vu" />
              </Stack>
            </Stack>
            <img className="hero-image" src={homeImages.spaRoom} alt="Phòng trị liệu An Mộc Spa với ánh sáng tự nhiên và cây xanh" width="728" height="470" fetchPriority="high" />
          </section>

          <section className="highlights three-columns" aria-label="Điểm nhấn trải nghiệm">
            {highlights.map(item => (
              <Stack className="highlight" key={item.label}>
                <Text as="p" className="eyebrow">{item.label}</Text>
                <Heading level={2} className="highlight-title">{item.title}</Heading>
                <Text as="p" className="highlight-description">{item.description}</Text>
              </Stack>
            ))}
          </section>

          <section className="about" aria-labelledby="about-title">
            <img className="about-image" src={homeImages.aboutRoom} alt="Không gian phòng trị liệu yên tĩnh nhìn ra khu vườn xanh" width="640" height="348" loading="lazy" />
            <Stack className="about-content">
              <Text as="p" className="eyebrow">VỀ AN MỘC SPA</Text>
              <Heading level={2} id="about-title" className="about-title">Một nơi để trở về<br />với chính mình.</Heading>
              <Text as="p" className="about-description">An Mộc hướng đến những trải nghiệm thư giãn và chăm sóc sắc đẹp nhẹ nhàng. Từ massage toàn thân đến chăm sóc da và gội đầu dưỡng sinh, bạn có thể lựa chọn khoảng thời gian phù hợp để nghỉ ngơi.</Text>
              <Button className="spa-button" label="Khám phá dịch vụ" variant="primary" href="/dich-vu" />
            </Stack>
          </section>

          <section id="dich-vu" className="services-section" aria-labelledby="services-title">
            <SectionHeading id="services-title" label="DỊCH VỤ NỔI BẬT" title="Chọn khoảng thời gian dành riêng cho bạn" description="Khám phá các dịch vụ đang nhận đặt lịch tại spa." />
            {status === 'loading' && <Text as="p" role="status">Đang tải dịch vụ…</Text>}
            {status === 'error' && <>
              <Text as="p" role="alert">Chưa tải được danh sách dịch vụ.</Text>
              <Button className="spa-button" label="Thử lại" onClick={retry} />
            </>}
            {status === 'ready' && !services.length && <Text as="p">Hiện chưa có dịch vụ nào nhận đặt lịch.</Text>}
            <Stack className="three-columns service-grid">
              {services.slice(0, 3).map(service => (
                <article className="service-card" key={service.id}>
                  <img className="service-image" src={serviceImage(service)} alt="" width="400" height="230" loading="lazy" />
                  <Heading level={3} className="service-title">{service.title}</Heading>
                  <Text as="p" className="service-description">{service.duration} phút{service.description ? ` · ${service.description}` : ''}</Text>
                  <Text as="p" className="service-price">{service.price}</Text>
                  <Button className="spa-button" label="Xem chi tiết" variant="primary" href={`/dich-vu/${service.id}`} />
                </article>
              ))}
            </Stack>
          </section>

          <section id="goi-lieu-trinh" className="packages-section" aria-labelledby="packages-title">
            <SectionHeading id="packages-title" label="CHĂM SÓC ĐỀU ĐẶN" title="Liệu trình cho nhịp sống của bạn" description="Lựa chọn các gói nhiều buổi, chủ động theo dõi và đặt lịch sử dụng." />
            <PackageListStatus state={packages} retry={retryPackages} />
            {packages.status === 'ready' && packages.data.items.length > 0 && <Stack className="three-columns package-grid">
              {packages.data.items.map(item => (
                <article className="package-card" key={item.id}>
                  <TreatmentPackageImage item={item} className="home-package-image" />
                  <Text as="p" className="eyebrow">{item.categoryName.toLocaleUpperCase('vi')}</Text>
                  <Heading level={3} className="package-title"><a href={packageDetailHref(item.id)}>{item.name}</a></Heading>
                  <Text as="p" className="body-copy">{packageUsageSummary(item)}</Text>
                  <Text as="p" className="package-price">{packagePrice(item)}</Text>
                </article>
              ))}
            </Stack>}
            <Button className="spa-button" label="Xem gói liệu trình" variant="primary" href="/goi-lieu-trinh" />
          </section>

          <HomeExperienceSection />
          <HomeBookingProcessSection onBook={book} />

          <section id="ho-tro" className="padded-section faq-section" aria-labelledby="faq-title">
            <SectionHeading id="faq-title" label="HỖ TRỢ" title="Trước khi bạn ghé An Mộc" description="Một số thông tin hữu ích cho trải nghiệm đầu tiên." />
            {faqs.map(item => (
              <article className="faq-card" key={item.question}>
                <Heading level={3} className="highlight-title">{item.question}</Heading>
                <Text as="p" className="body-copy">{item.answer}</Text>
              </article>
            ))}
          </section>
        </main>

      </CustomerLayout>
      <FeatureNotice dialogRef={dialogRef} message={message} />
    </>
  );
}
