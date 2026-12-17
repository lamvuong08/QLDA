import type { CatalogSection } from './routes.ts';

export type CatalogOption = { id: number; name: string; visible: boolean };
type CommonDetails = { name: string; price: string; visible: boolean; image: string };
export type ServiceDetails = CommonDetails & {
  section: 'services'; categoryId: number; minutes: number; description: string;
  detailedDescription: string; benefits: string; process: string; notes: string;
};
export type PackageDetails = CommonDetails & {
  section: 'packages'; serviceId: number; sessions: number; validityDays: number; description: string; policy: string;
};
export type CatalogEntryDetails = ServiceDetails | PackageDetails;
export type CatalogEntry = (ServiceDetails & { categoryName: string; categoryVisible: boolean }
  | PackageDetails & { serviceName: string; serviceVisible: boolean }) & { id: number };
export type CatalogField = 'name' | 'categoryId' | 'serviceId' | 'price' | 'minutes' | 'sessions' | 'validityDays'
  | 'description' | 'detailedDescription' | 'benefits' | 'process' | 'notes' | 'policy' | 'image';

const vietnamesePrice = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function formatCatalogPrice(price: string) {
  return `${vietnamesePrice.format(Number(price))} đ`;
}

export function catalogCode(section: CatalogSection, id: number) {
  return `${section === 'services' ? 'DV' : 'GL'}${String(id).padStart(2, '0')}`;
}

export function optionLabel(option: CatalogOption) {
  return option.visible ? option.name : `${option.name} (Đã ẩn)`;
}

function isImageUrl(value: string) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export function validateCatalogEntry(
  section: CatalogSection, fields: { get(name: CatalogField | 'visible'): unknown }, options: readonly CatalogOption[],
) {
  const errors: Partial<Record<CatalogField, string>> = {};
  const read = (name: CatalogField) => String(fields.get(name) ?? '').trim();
  function readText(field: CatalogField, max: number) {
    const value = read(field);
    if (value.length > max) errors[field] = `Nhập tối đa ${max} ký tự.`;
    return value;
  }
  function readInteger(field: CatalogField, min: number, max: number) {
    const raw = read(field);
    const value = Number(raw);
    if (!/^\d+$/.test(raw) || value < min || value > max) {
      errors[field] = `Nhập số nguyên từ ${min} đến ${max}.`;
    }
    return value;
  }
  function readParent(field: 'categoryId' | 'serviceId', message: string) {
    const id = readInteger(field, 1, 2147483647);
    if (errors[field] || !options.some(option => option.id === id)) errors[field] = message;
    return id;
  }

  const name = readText('name', 150);
  if (!name) errors.name = 'Vui lòng nhập tên.';
  const price = read('price');
  if (!/^\d{1,13}(?:\.\d{1,2})?$/.test(price) || Number(price) <= 0) {
    errors.price = 'Nhập giá lớn hơn 0, tối đa 13 chữ số nguyên và 2 chữ số thập phân sau dấu chấm.';
  }
  const image = readText('image', 500);
  if (image && !isImageUrl(image)) {
    errors.image = 'Nhập đường dẫn ảnh bắt đầu bằng http:// hoặc https://.';
  }
  const common = { name, price, image, visible: fields.get('visible') === 'on' };

  const details: CatalogEntryDetails = section === 'services'
    ? {
        ...common, section, categoryId: readParent('categoryId', 'Vui lòng chọn loại dịch vụ.'),
        minutes: readInteger('minutes', 1, 1440), description: readText('description', 500),
        detailedDescription: readText('detailedDescription', 5000), benefits: readText('benefits', 5000),
        process: readText('process', 5000), notes: readText('notes', 5000),
      }
    : {
        ...common, section, serviceId: readParent('serviceId', 'Vui lòng chọn dịch vụ liên kết.'),
        sessions: readInteger('sessions', 2, 1000), validityDays: readInteger('validityDays', 1, 3650),
        description: readText('description', 5000), policy: readText('policy', 5000),
      };
  return { details: Object.keys(errors).length ? null : details, errors };
}
