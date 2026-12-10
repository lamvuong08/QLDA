import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import type { TreatmentPackage } from './data';

export function TreatmentPackageCard({ item }: { item: TreatmentPackage }) {
  return (
    <article className="treatment-package-card" aria-labelledby={`package-${item.id}`}>
      <img className="treatment-package-image" src={item.image} alt={item.imageAlt} width="400" height="210" />
      <Heading level={2} id={`package-${item.id}`} className="treatment-package-title">{item.title}</Heading>
      <Text as="p" className="treatment-package-duration">{item.duration}<span className="package-desktop-copy"> · {item.categoryName}</span></Text>
      <Text as="p" className="treatment-package-price">{item.price}</Text>
      <Button className="spa-button" label="Xem chi tiết" variant="primary" href={`/goi-lieu-trinh/${item.id}`} />
    </article>
  );
}
