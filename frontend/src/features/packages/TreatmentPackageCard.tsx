import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { packageDetailHref, packagePrice, packageUsageSummary } from './packagePresentation';
import { TreatmentPackageImage } from './TreatmentPackageImage';
import type { TreatmentPackage } from './packages.api';

export function TreatmentPackageCard({ item }: { item: TreatmentPackage }) {
  return (
    <article className="treatment-package-card" aria-labelledby={`package-${item.id}`}>
      <TreatmentPackageImage item={item} />
      <Heading level={2} id={`package-${item.id}`} className="treatment-package-title">{item.name}</Heading>
      <Text as="p" className="treatment-package-duration">{packageUsageSummary(item)}<span className="package-desktop-copy"> · {item.categoryName}</span></Text>
      <Text as="p" className="treatment-package-price">{packagePrice(item)}</Text>
      <Button className="spa-button" label="Xem chi tiết" variant="primary" href={packageDetailHref(item.id)} />
    </article>
  );
}
