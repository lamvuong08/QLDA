import massage from '../../assets/home/massage.png';
import skincare from '../../assets/home/skincare.png';
import hairSpa from '../../assets/home/hair-spa.png';
import type { BookingService } from './booking.api';

/** Catalog rows usually have no picture yet (hinh_anh NULL): fall back to an illustration for the category. */
export function serviceImage(service: Pick<BookingService, 'categoryLabel' | 'imageUrl'>) {
  if (service.imageUrl) return service.imageUrl;
  const name = service.categoryLabel.toLocaleLowerCase('vi');
  return name.includes('massage') ? massage : name.includes('gội') || name.includes('tóc') ? hairSpa : skincare;
}
