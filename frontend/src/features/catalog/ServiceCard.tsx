import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Stack } from '@astryxdesign/core/Stack';
import { Icon } from '@astryxdesign/core/Icon';
import { Clock3 } from 'lucide-react';
import type { BookingService } from '../booking/booking.api';
import { serviceImage } from '../booking/serviceImage';

export function ServiceCard({ service }: { service: BookingService }) {
  return (
    <article className="service-card catalog-service-card" aria-labelledby={`service-${service.id}`}>
      <img className="service-image" src={serviceImage(service)} alt="" width="400" height="230" loading="lazy" />
      <Stack className="catalog-card-heading">
        <Text className="catalog-card-category">{service.categoryLabel}</Text>
        <Heading level={2} id={`service-${service.id}`} className="service-title">{service.title}</Heading>
      </Stack>
      <Text as="p" className="service-description catalog-card-duration"><Icon icon={Clock3} size="sm" />{service.duration} phút</Text>
      <Stack className="catalog-card-bottom">
        <Text as="p" className="service-price">{service.price}</Text>
        <Button className="spa-button" label="Xem chi tiết" variant="primary" href={`/dich-vu/${service.id}`} />
      </Stack>
    </article>
  );
}
