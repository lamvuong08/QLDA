import { formatOrderPrice } from '../orders/orderPresentation.ts';
import type { TreatmentPackage } from './packages.api.ts';

type PackageUsage = Pick<TreatmentPackage, 'sessions' | 'minutesPerSession' | 'validityDays'>;

export function packageUsageSummary(item: PackageUsage) {
  const duration = `${item.sessions} buổi · ${item.minutesPerSession} phút/buổi`;
  return item.validityDays === null ? duration : `${duration} · thời hạn ${item.validityDays} ngày`;
}

export function packageValidityLabel(item: Pick<TreatmentPackage, 'validityDays'>) {
  return item.validityDays === null
    ? 'Thời hạn sử dụng sẽ được cập nhật.'
    : `Thời hạn sử dụng: ${item.validityDays} ngày.`;
}

export function packagePrice(item: Pick<TreatmentPackage, 'priceValue'>) {
  return formatOrderPrice(String(item.priceValue));
}

export function packageDetailHref(id: string) {
  return `/goi-lieu-trinh/${id}`;
}

export function packageBookingHref(item: Pick<TreatmentPackage, 'serviceId'>) {
  return `/dat-lich?${new URLSearchParams({ service: item.serviceId })}`;
}

export function resolvePackageImage(image: string | null, siteOrigin: string, apiBaseUrl: string) {
  if (!image) return null;
  try {
    const url = new URL(image, new URL(apiBaseUrl, siteOrigin).origin);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
