import { useRef, useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { SectionHeading } from '../components/SectionHeading';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { HomeBookingProcessSection, HomeExperienceSection } from '../features/home/HomeWellnessSections';
import { faqs, highlights, homeImages, packages, services } from '../features/home/content';

// C01 / QLDA-10, Figma node 1:21. Homepage only; no API requests.
export function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const noticeDialog = useRef<HTMLDialogElement>(null);

  function showUpcoming(feature: string) {
    setNotice(`${feature} sẽ được triển khai ở màn hình tiếp theo.`);
    setMenuOpen(false);
    noticeDialog.current?.showModal();
  }

  const book = () => showUpcoming('Chức năng đặt lịch');

  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <CustomerLayout footer={{ onBook: book }}>
        <header className="site-header">
          <a className="brand" href="#trang-chu" aria-label="An Mộc — Trang chủ">AN MỘC</a>
          <button className="menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? 'Đóng' : 'Menu'}
          </button>
          <nav id="main-navigation" className={`navigation${menuOpen ? ' is-open' : ''}`} aria-label="Điều hướng chính">
            <a href="#trang-chu" aria-current="page" onClick={() => setMenuOpen(false)}>Trang chủ</a>
            <a href="#dich-vu" onClick={() => setMenuOpen(false)}>Dịch vụ</a>
            <a href="#goi-lieu-trinh" onClick={() => setMenuOpen(false)}>Gói liệu trình</a>
            <button type="button" onClick={() => showUpcoming('Lịch của tôi')}>Lịch của tôi</button>
            <button type="button" onClick={() => showUpcoming('Đăng nhập')}>Đăng nhập</button>
            <Button className="spa-button" label="Đặt lịch ngay" variant="primary" onClick={book} />
          </nav>
        </header>

        <main id="main-content" className="home-main">
          <section className="hero" aria-labelledby="hero-title">
            <Stack className="hero-backdrop">
              <img className="hero-background-image" src={homeImages.spaRoom} alt="" aria-hidden="true" />
              <Stack className="hero-glass">
                <Heading level={1} id="hero-title" className="hero-title">Một khoảng lặng<br />cho chính mình.</Heading>
                <Text as="p" className="hero-description">Dịch vụ thư giãn và chăm sóc sắc đẹp tại An Mộc Spa.</Text>
                <Button className="spa-button hero-button" label="Khám phá dịch vụ" href="#dich-vu" />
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
              <Button className="spa-button" label="Khám phá dịch vụ" variant="primary" href="#dich-vu" />
            </Stack>
          </section>

          <section id="dich-vu" className="services-section" aria-labelledby="services-title">
            <SectionHeading id="services-title" label="DỊCH VỤ NỔI BẬT" title="Chọn khoảng thời gian dành riêng cho bạn" description="Ba trải nghiệm thư giãn và chăm sóc bản thân, với mức giá và thời lượng rõ ràng." />
            <Stack className="three-columns service-grid">
              {services.map(service => (
                <article className="service-card" key={service.id}>
                  <img className="service-image" src={service.image} alt={service.alt} width="400" height="230" loading="lazy" />
                  <Heading level={3} className="service-title">{service.title}</Heading>
                  <Text as="p" className="service-description">{service.description}</Text>
                  <Text as="p" className="service-price">{service.price}</Text>
                  <Button className="spa-button" label="Xem chi tiết" variant="primary" onClick={() => showUpcoming(`Chi tiết dịch vụ ${service.title.toLocaleLowerCase('vi')}`)} />
                </article>
              ))}
            </Stack>
          </section>

          <section id="goi-lieu-trinh" className="packages-section" aria-labelledby="packages-title">
            <SectionHeading id="packages-title" label="CHĂM SÓC ĐỀU ĐẶN" title="Liệu trình cho nhịp sống của bạn" description="Lựa chọn các gói nhiều buổi, chủ động theo dõi và đặt lịch sử dụng." />
            <Stack className="three-columns package-grid">
              {packages.map(item => (
                <article className="package-card" key={item.title}>
                  <Text as="p" className="eyebrow">{item.label}</Text>
                  <Heading level={3} className="package-title">{item.title}</Heading>
                  <Text as="p" className="body-copy">{item.duration}</Text>
                  <Text as="p" className="package-price">{item.price}</Text>
                </article>
              ))}
            </Stack>
            <Button className="spa-button" label="Xem gói liệu trình" variant="primary" onClick={() => showUpcoming('Danh mục gói liệu trình')} />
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
      <dialog ref={noticeDialog} className="feature-dialog" aria-labelledby="notice-title" onClick={event => { if (event.target === event.currentTarget) noticeDialog.current?.close(); }}>
        <Stack className="dialog-content">
          <Heading level={2} id="notice-title" className="small-title">An Mộc Spa</Heading>
          <Text as="p" className="body-copy">{notice}</Text>
          <Button className="spa-button" label="Đóng" variant="primary" onClick={() => noticeDialog.current?.close()} />
        </Stack>
      </dialog>
    </>
  );
}
