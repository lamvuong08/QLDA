import { packageFallbackImage } from '../booking/serviceImage';
import { apiBaseUrl } from '../../services/apiClient';
import { resolvePackageImage } from './packagePresentation';
import type { TreatmentPackage } from './packages.api';

export function TreatmentPackageImage({
  item,
  detail = false,
  className,
}: {
  item: TreatmentPackage;
  detail?: boolean;
  className?: string;
}) {
  const fallback = packageFallbackImage({ id: item.id, categoryName: item.categoryName });
  const image = resolvePackageImage(item.image, window.location.origin, apiBaseUrl);
  const baseClass = detail ? 'treatment-package-detail-image' : 'treatment-package-image';

  return (
    <img
      className={className ? `${baseClass} ${className}` : baseClass}
      src={image ?? fallback}
      alt=""
      width={detail ? 634 : 400}
      height={detail ? 240 : 210}
      loading="lazy"
      onError={event => {
        if (event.currentTarget.getAttribute('src') !== fallback) {
          event.currentTarget.src = fallback;
        }
      }}
    />
  );
}
