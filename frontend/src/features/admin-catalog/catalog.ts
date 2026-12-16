import type { CatalogSection } from './routes.ts';

export const serviceCategories = ['Massage', 'Chăm sóc da', 'Dưỡng sinh'] as const;

type CatalogDetails = {
  name: string;
  price: number;
  visible: boolean;
};

export type CatalogEntryDetails = CatalogDetails & (
  | { section: 'services'; category: string; minutes: number; description: string }
  | { section: 'packages'; serviceId: string; sessions: number; policy: string }
);

export type CatalogEntry = CatalogEntryDetails & { id: string };
export type CatalogField = 'name' | 'category' | 'serviceId' | 'price' | 'minutes' | 'sessions' | 'description' | 'policy';
export type CatalogFields = { get(name: CatalogField | 'visible'): unknown };

function searchText(value: string) {
  return value.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');
}

export function filterCatalog(entries: readonly CatalogEntry[], section: CatalogSection, query: string) {
  const needle = searchText(query);
  return entries.filter(entry => entry.section === section
    && [entry.id, entry.name].some(value => searchText(value).includes(needle)));
}

function positiveInteger(value: string) {
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
}

export function validateCatalogEntry(section: CatalogSection, fields: CatalogFields, entries: readonly CatalogEntry[]) {
  const read = (name: CatalogField) => String(fields.get(name) ?? '').trim();
  const errors: Partial<Record<CatalogField, string>> = {};
  const name = read('name');
  const price = read('price');
  if (!name) errors.name = 'Vui lòng nhập tên.';
  if (!positiveInteger(price)) errors.price = 'Nhập giá bằng số nguyên dương (VNĐ).';

  const common = { name, price: Number(price), visible: fields.get('visible') === 'on' };
  let details: CatalogEntryDetails;

  if (section === 'services') {
    const category = read('category');
    const minutes = read('minutes');
    const description = read('description');
    if (!serviceCategories.some(option => option === category)) errors.category = 'Vui lòng chọn loại dịch vụ.';
    if (!positiveInteger(minutes)) errors.minutes = 'Nhập thời lượng bằng số nguyên dương.';
    if (!description) errors.description = 'Vui lòng nhập mô tả.';
    details = { ...common, section, category, minutes: Number(minutes), description };
  } else {
    const serviceId = read('serviceId');
    const sessions = read('sessions');
    if (!entries.some(entry => entry.section === 'services' && entry.id === serviceId)) {
      errors.serviceId = 'Vui lòng chọn dịch vụ liên kết.';
    }
    if (!positiveInteger(sessions)) errors.sessions = 'Nhập số buổi bằng số nguyên dương.';
    details = { ...common, section, serviceId, sessions: Number(sessions), policy: read('policy') };
  }

  return { errors, details: Object.keys(errors).length ? null : details };
}

export function saveCatalogEntry(entries: readonly CatalogEntry[], details: CatalogEntryDetails, existingId?: string) {
  if (existingId) {
    return entries.map(entry => entry.id === existingId && entry.section === details.section ? { ...details, id: existingId } : entry);
  }
  const prefix = details.section === 'services' ? 'DV' : 'GL';
  const last = entries.reduce((max, entry) => entry.section === details.section
    ? Math.max(max, Number(entry.id.slice(prefix.length)) || 0) : max, 0);
  return [...entries, { ...details, id: prefix + String(last + 1).padStart(2, '0') }];
}

export function setCatalogVisibility(entries: readonly CatalogEntry[], id: string, visible: boolean) {
  return entries.map(entry => entry.id === id ? { ...entry, visible } : entry);
}
