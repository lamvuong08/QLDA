import { treatmentPackages } from '../packages/data';
import type { CatalogEntry } from './catalog';

const serviceSamples = [
  { id: 'DV01', name: 'Massage thư giãn', category: 'Massage', minutes: 60, price: 450000, description: 'Massage toàn thân giúp thư giãn.' },
  { id: 'DV02', name: 'Chăm sóc da cơ bản', category: 'Chăm sóc da', minutes: 75, price: 550000, description: 'Làm sạch và chăm sóc da mặt.' },
  { id: 'DV03', name: 'Gội đầu dưỡng sinh', category: 'Dưỡng sinh', minutes: 45, price: 280000, description: 'Gội đầu kết hợp massage thư giãn.' },
];

const services: CatalogEntry[] = serviceSamples.map(sample => ({
  ...sample, section: 'services', visible: true,
}));

const packageLinks = [
  { packageId: 'an-nhien', id: 'GL01', serviceId: 'DV01' },
  { packageId: 'rang-ro', id: 'GL02', serviceId: 'DV02' },
  { packageId: 'thu-thai', id: 'GL03', serviceId: 'DV03' },
];

const packages: CatalogEntry[] = packageLinks.flatMap(({ packageId, id, serviceId }) => {
  const item = treatmentPackages.find(item => item.id === packageId);
  return item ? [{
    section: 'packages', id, name: item.title, serviceId, sessions: item.sessions, price: item.priceValue,
    policy: item.validityDays ? `${item.validityDays} ngày (mẫu)` : '', visible: true,
  }] : [];
});

const initialCatalog = [...services, ...packages];
const storageKey = (adminId: number) => `an-moc:admin-catalog:v1:${adminId}`;

export function readCatalog(adminId: number): CatalogEntry[] {
  const saved = window.sessionStorage.getItem(storageKey(adminId));
  if (!saved) return initialCatalog;
  const entries: unknown = JSON.parse(saved);
  if (!Array.isArray(entries)) throw new Error('Dữ liệu danh mục không hợp lệ.');
  return entries;
}

export function writeCatalog(adminId: number, entries: CatalogEntry[]) {
  window.sessionStorage.setItem(storageKey(adminId), JSON.stringify(entries));
}
