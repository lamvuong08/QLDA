import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import '../styles/footer.css';

export type FooterContact = {
  hotline?: string;
  email?: string;
  address?: string;
  openingHours?: string;
};

export type CustomerFooterProps = {
  onBook: () => void;
  logoSrc?: string;
  contact?: FooterContact;
  bookingHref?: string;
  assistantHref?: string;
  appointmentsHref?: string;
  termsHref?: string;
  privacyHref?: string;
};

export function CustomerFooter({ onBook, logoSrc, contact = {}, bookingHref, assistantHref, appointmentsHref, termsHref, privacyHref }: CustomerFooterProps) {
  const hasContact = Object.values(contact).some(value => value?.trim());

  return (
    <footer className="customer-footer" aria-label="Thông tin An Mộc Spa">
      <Stack className="customer-footer-container">
        <Stack className="customer-footer-columns">
          <Stack className="customer-footer-group">
            <a className="customer-footer-brand" href="#trang-chu" aria-label="An Mộc Spa — Trang chủ">
              {logoSrc && <img className="customer-footer-logo" src={logoSrc} alt="" width="48" height="48" />}
              <Text className="customer-footer-brand-name">AN MỘC SPA</Text>
            </a>
            <Text as="p" className="customer-footer-copy">Chạm vào sự an yên.<br />Dành thời gian cho chính mình.</Text>
          </Stack>

          <Stack className="customer-footer-group">
            <Heading level={2} className="customer-footer-title">Khám phá</Heading>
            <nav className="customer-footer-nav" aria-label="Khám phá An Mộc">
              <a href="#trang-chu">Trang chủ</a>
              <a href="#dich-vu">Dịch vụ</a>
              <a href="#goi-lieu-trinh">Gói liệu trình</a>
              {bookingHref ? <a href={bookingHref}>Đặt lịch hẹn</a> : <button type="button" onClick={onBook}>Đặt lịch hẹn</button>}
            </nav>
          </Stack>

          <Stack className="customer-footer-group">
            <Heading level={2} className="customer-footer-title">Hỗ trợ khách hàng</Heading>
            <nav className="customer-footer-nav" aria-label="Hỗ trợ khách hàng">
              {assistantHref && <a href={assistantHref}>Trợ lý An Mộc AI</a>}
              {appointmentsHref && <a href={appointmentsHref}>Lịch hẹn của tôi</a>}
              <a href="#ho-tro">Câu hỏi thường gặp</a>
              {privacyHref && <a href={privacyHref}>Chính sách bảo mật</a>}
            </nav>
          </Stack>

          <Stack className="customer-footer-group">
            <Heading level={2} className="customer-footer-title">Liên hệ</Heading>
            {hasContact ? (
              <address className="customer-footer-contact">
                {contact.hotline && <a href={`tel:${contact.hotline.replace(/[^+\d]/g, '')}`}>Hotline: {contact.hotline}</a>}
                {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
                {contact.address && <Text as="p" className="customer-footer-copy">{contact.address}</Text>}
                {contact.openingHours && <Text as="p" className="customer-footer-copy">Giờ hoạt động: {contact.openingHours}</Text>}
              </address>
            ) : <Text as="p" className="customer-footer-copy">Thông tin liên hệ sẽ được cập nhật.</Text>}
            <Button className="customer-footer-cta" label="Đặt lịch ngay" variant="primary" href={bookingHref} onClick={bookingHref ? undefined : onBook} />
          </Stack>
        </Stack>

        <Stack className="customer-footer-bottom">
          <Text as="p" className="customer-footer-copyright">© 2026 An Mộc Spa. All rights reserved.</Text>
          {(termsHref || privacyHref) && (
            <nav className="customer-footer-legal" aria-label="Điều khoản và chính sách">
              {termsHref && <a href={termsHref}>Điều khoản sử dụng</a>}
              {privacyHref && <a href={privacyHref}>Chính sách bảo mật</a>}
            </nav>
          )}
        </Stack>
      </Stack>
    </footer>
  );
}
