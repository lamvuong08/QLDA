import type { ServiceCategory, SpaService } from './data';

export type ServiceRanges = { minPrice: string; maxPrice: string; minDuration: string; maxDuration: string };
export const emptyRanges: ServiceRanges = { minPrice: '', maxPrice: '', minDuration: '', maxDuration: '' };
export type ServiceRangeErrors = Partial<Record<keyof ServiceRanges, string>>;

export function validateServiceRanges(ranges: ServiceRanges): ServiceRangeErrors {
  const errors: ServiceRangeErrors = {};
  for (const key of Object.keys(ranges) as (keyof ServiceRanges)[]) {
    const value = ranges[key];
    if (value.trim() === '') continue;
    const number = Number(value);
    if (!Number.isFinite(number) || !Number.isInteger(number)) {
      errors[key] = 'Vui lòng nhập một số nguyên hợp lệ.';
    } else if (number < 0) {
      errors[key] = 'Giá trị không được âm.';
    }
  }
  if (!errors.minPrice && !errors.maxPrice && ranges.minPrice !== '' && ranges.maxPrice !== '' && Number(ranges.minPrice) > Number(ranges.maxPrice)) {
    errors.maxPrice = 'Giá đến phải lớn hơn hoặc bằng giá từ.';
  }
  if (!errors.minDuration && !errors.maxDuration && ranges.minDuration !== '' && ranges.maxDuration !== '' && Number(ranges.minDuration) > Number(ranges.maxDuration)) {
    errors.maxDuration = 'Thời lượng đến phải lớn hơn hoặc bằng thời lượng từ.';
  }
  return errors;
}

function normalizeSearch(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLocaleLowerCase('vi').trim();
}

export function filterServices(services: SpaService[], query: string, category: ServiceCategory, ranges: ServiceRanges) {
  const search = normalizeSearch(query);
  return services.filter(service =>
    normalizeSearch(service.title).includes(search)
    && (category === 'all' || service.category === category)
    && (ranges.minPrice === '' || service.priceValue >= Number(ranges.minPrice))
    && (ranges.maxPrice === '' || service.priceValue <= Number(ranges.maxPrice))
    && (ranges.minDuration === '' || service.duration >= Number(ranges.minDuration))
    && (ranges.maxDuration === '' || service.duration <= Number(ranges.maxDuration)),
  );
}
