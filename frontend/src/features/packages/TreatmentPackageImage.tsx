import { serviceImage } from '../booking/serviceImage';
import { apiBaseUrl } from '../../services/apiClient';
import { resolvePackageImage } from './packagePresentation';
import type { TreatmentPackage } from './packages.api';

export function TreatmentPackageImage({ item, detail = false }: { item: TreatmentPackage; detail?: boolean }) {
  const fallback = serviceImage({ imageUrl: null, categoryLabel: item.categoryName });
  const image = resolvePackageImage(item.image, window.location.origin, apiBaseUrl);

  return <img className={detail ? 'treatment-package-detail-image' : 'treatment-package-image'}
    src={image ?? fallback} alt="" width={detail ? 634 : 400} height={detail ? 240 : 210}
    loading={detail ? undefined : 'lazy'} onError={event => {
      if (event.currentTarget.getAttribute('src') !== fallback) event.currentTarget.src = fallback;
    }} />;
}
