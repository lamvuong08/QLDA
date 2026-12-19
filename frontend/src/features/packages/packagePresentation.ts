import type { TreatmentPackage } from './data';

type PackageUsage = Pick<TreatmentPackage, 'sessions' | 'minutesPerSession' | 'validityDays'>;

export function packageUsageSummary(item: PackageUsage) {
  const duration = `${item.sessions} buổi · ${item.minutesPerSession} phút/buổi`;
  return item.validityDays === null ? duration : `${duration} · thời hạn minh họa ${item.validityDays} ngày`;
}

export function packageValidityLabel(item: Pick<TreatmentPackage, 'validityDays'>) {
  return item.validityDays === null
    ? 'Thời hạn sử dụng sẽ được cập nhật.'
    : `Thời hạn minh họa: ${item.validityDays} ngày.`;
}
