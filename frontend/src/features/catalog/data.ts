import massage from '../../assets/home/massage.png';
import skincare from '../../assets/home/skincare.png';
import hairSpa from '../../assets/home/hair-spa.png';
import { formatPrice } from './format';

export type ServiceCategory = 'all' | 'massage' | 'skin' | 'hair';

export interface SpaService {
  id: string;
  title: string;
  description: string;
  price: string;
  priceValue: number;
  duration: number;
  category: Exclude<ServiceCategory, 'all'>;
  categoryLabel: string;
  image: string;
  alt: string;
  summary: string;
  includes: string;
}

// Local catalog data. A future API adapter can return the same SpaService shape.
const mockServices: Omit<SpaService, 'price'>[] = [
  {
    id: 'massage', title: 'Massage thư giãn', description: '60 phút · Toàn thân',
    priceValue: 450000, duration: 60, category: 'massage', categoryLabel: 'Massage',
    image: massage, alt: 'Liệu pháp massage lưng trong không gian spa',
    summary: 'Thư giãn toàn thân với thao tác nhẹ nhàng.',
    includes: 'Bao gồm: thời gian thư giãn, không gian riêng và chuẩn bị trước buổi.',
  },
  {
    id: 'cham-soc-da', title: 'Chăm sóc da cơ bản', description: '75 phút · Da mặt',
    priceValue: 550000, duration: 75, category: 'skin', categoryLabel: 'Chăm sóc da',
    image: skincare, alt: 'Chuyên viên chăm sóc da mặt cho khách hàng',
    summary: 'Chăm sóc da cơ bản dành cho vùng da mặt.',
    includes: 'Thời lượng dịch vụ: 75 phút. Xem giá và điều kiện đặt lịch trước khi xác nhận.',
  },
  {
    id: 'goi-duong-sinh', title: 'Gội đầu dưỡng sinh', description: '45 phút · Thư giãn',
    priceValue: 280000, duration: 45, category: 'hair', categoryLabel: 'Dưỡng sinh',
    image: hairSpa, alt: 'Khách hàng thư giãn với dịch vụ gội đầu dưỡng sinh',
    summary: 'Gội đầu dưỡng sinh, một trải nghiệm thư giãn tại An Mộc Spa.',
    includes: 'Thời lượng dịch vụ: 45 phút. Xem giá và điều kiện đặt lịch trước khi xác nhận.',
  },
];

export const services: SpaService[] = mockServices.map(service => ({ ...service, price: formatPrice(service.priceValue) }));

const catalogCategories = new Map(services.map(service => [service.category, service.categoryLabel]));
export const categories: { value: ServiceCategory; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  ...Array.from(catalogCategories, ([value, label]) => ({ value, label })),
];
