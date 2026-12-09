import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { ArrowRight, CalendarCheck, HeartHandshake, Leaf } from 'lucide-react';
import { SectionHeading } from '../../components/SectionHeading';
import { bookingSteps, experiences } from './content';
import '../../styles/wellness.css';

const experienceIcons = [Leaf, HeartHandshake, CalendarCheck];

export function HomeExperienceSection() {
  return (
    <section className="wellness-section experience-section" aria-labelledby="experience-title">
      <SectionHeading id="experience-title" label="TRẢI NGHIỆM AN MỘC" title="Từng chi tiết, một chút an yên" description="Những điều An Mộc hướng đến trong mỗi lần bạn ghé thăm." />
      <Stack className="wellness-feature-grid">
        {experiences.map((item, index) => (
          <article className="wellness-feature-card" key={item.label}>
            <Stack className="wellness-icon-circle" aria-hidden="true">
              <Icon icon={experienceIcons[index]} size="lg" className="wellness-icon" />
            </Stack>
            <Heading level={3} className="wellness-item-title">{item.title}</Heading>
            <Text as="p" className="wellness-copy">{item.description}</Text>
          </article>
        ))}
      </Stack>
    </section>
  );
}

export function HomeBookingProcessSection({ onBook }: { onBook: () => void }) {
  return (
    <section className="wellness-section booking-process-section" aria-labelledby="booking-title">
      <SectionHeading id="booking-title" label="ĐẶT LỊCH ĐƠN GIẢN" title="Ba bước để bắt đầu thư giãn" description="Thao tác trực tuyến ngay trên An Mộc Spa." />
      <ol className="booking-process-list">
        {bookingSteps.map(item => (
          <li className="booking-process-step" key={item.label} aria-label={item.label}>
            <Text as="p" className="booking-process-number" aria-hidden="true">{item.label.slice(-2)}</Text>
            <Stack className="booking-process-copy">
              <Heading level={3} className="wellness-item-title">{item.title}</Heading>
              <Text as="p" className="wellness-copy">{item.description}</Text>
            </Stack>
          </li>
        ))}
      </ol>
      <Button className="spa-button booking-process-cta" label="Đặt lịch ngay" variant="primary" endContent={<Icon icon={ArrowRight} size="sm" />} onClick={onBook} />
    </section>
  );
}
