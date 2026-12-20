import massage from '../../assets/home/massage.png';
import skincare from '../../assets/home/skincare.png';
import hairSpa from '../../assets/home/hair-spa.png';
import { formatPrice } from '../catalog/format';

export interface TreatmentPackage {
  id: string;
  name: string;
  title: string;
  label: string;
  serviceName: string;
  categoryName: string;
  sessions: number;
  minutesPerSession: number;
  duration: string;
  priceValue: number;
  price: string;
  validityDays: number | null;
  image: string;
  imageAlt: string;
}

// Figma C04/C05. Only An nhiên has a specified illustrative validity period.
const packageData: Omit<TreatmentPackage, 'title' | 'duration' | 'price'>[] = [
  {
    id: 'an-nhien', name: 'An nhiên', label: 'MASSAGE',
    serviceName: 'massage thư giãn', categoryName: 'Massage',
    sessions: 5, minutesPerSession: 60, priceValue: 1990000, validityDays: 90,
    image: massage, imageAlt: 'Massage thư giãn trong gói An nhiên',
  },
  {
    id: 'rang-ro', name: 'Rạng rỡ', label: 'CHĂM SÓC DA',
    serviceName: 'chăm sóc da', categoryName: 'Chăm sóc da',
    sessions: 6, minutesPerSession: 75, priceValue: 2850000, validityDays: null,
    image: skincare, imageAlt: 'Chăm sóc da mặt trong gói Rạng rỡ',
  },
  {
    id: 'thu-thai', name: 'Thư thái', label: 'DƯỠNG SINH',
    serviceName: 'gội đầu dưỡng sinh', categoryName: 'Dưỡng sinh',
    sessions: 4, minutesPerSession: 45, priceValue: 990000, validityDays: null,
    image: hairSpa, imageAlt: 'Gội đầu dưỡng sinh trong gói Thư thái',
  },
];

export const treatmentPackages: TreatmentPackage[] = packageData.map(item => ({
  ...item,
  title: `${item.name} ${item.sessions} buổi`,
  duration: `${item.sessions} × ${item.minutesPerSession} phút`,
  price: formatPrice(item.priceValue),
}));
