import type { ApiRequest } from '../../services/apiClient';
import type { SpaService } from '../catalog/data';
import { formatPrice } from '../catalog/format.ts';
import { isDate, spaNow } from './model.ts';

export type BookingService = Pick<SpaService, 'id' | 'title' | 'duration' | 'price' | 'image' | 'alt'>;

type CatalogService = {
  dichvu_id: number;
  ten_dich_vu: string;
  don_gia: string;
  thoi_luong: number;
  hinh_anh: string | null;
};

type Availability = {
  serviceId: number;
  date: string;
  timeZone: string;
  durationMinutes: number;
  price: string;
  slots: { time: string; startAt: string; endAt: string }[];
};

function bookingService(row: CatalogService): BookingService {
  return { id: String(row.dichvu_id), title: row.ten_dich_vu, image: row.hinh_anh ?? '', alt: '', duration: row.thoi_luong, price: formatPrice(Number(row.don_gia)) };
}

export async function listBookingServices(request: ApiRequest) {
  const services = new Map<string, BookingService>();
  let lastPage = 1;
  for (let page = 1; page <= lastPage; page++) {
    const { body } = await request<CatalogService[]>(`/services?sort_by=name&sort_order=asc&limit=100&page=${page}`);
    const { pagination } = body as typeof body & { pagination?: { total_pages: number } };
    if (!Array.isArray(body.data) || !pagination || !Number.isSafeInteger(pagination.total_pages) || pagination.total_pages < 0) {
      throw new Error('Invalid catalog response');
    }
    lastPage = pagination.total_pages;
    for (const row of body.data) services.set(String(row.dichvu_id), bookingService(row));
  }
  return [...services.values()];
}

export function resolveBookingService(services: BookingService[], requested: string, legacyTitle?: string) {
  if (!requested) return services[0]?.id ?? '';
  const match = services.find(service => service.id === requested);
  if (match || !legacyTitle) return match?.id ?? '';
  const exact = services.filter(service => service.title === legacyTitle);
  if (exact.length) return exact.length === 1 ? exact[0].id : '';
  const seeded = services.filter(service => service.title === `DEMO29 ${legacyTitle}`);
  return seeded.length === 1 ? seeded[0].id : '';
}

export async function getBookingService(request: ApiRequest, id: string) {
  const { body } = await request<CatalogService>(`/services/${id}`);
  return bookingService(body.data);
}

export async function getAvailability(request: ApiRequest, id: string, date: string) {
  const { body: { data } } = await request<Availability>(`/services/${id}/available-slots?${new URLSearchParams({ date })}`);
  if (data?.serviceId !== Number(id) || data.date !== date || data.timeZone !== 'Asia/Ho_Chi_Minh'
      || !Array.isArray(data.slots) || !Number.isInteger(data.durationMinutes) || data.durationMinutes <= 0
      || typeof data.price !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(data.price)
      || data.slots.some(slot => !slot || !isSlotTime(slot.time))) {
    throw new Error('Invalid availability response');
  }
  return { times: [...new Set(data.slots.map(slot => slot.time))].sort(), duration: data.durationMinutes, price: formatPrice(Number(data.price)) };
}

export function isSlotTime(time: string) {
  return /^(?:[01]\d|2[0-3]):(?:00|30)$/.test(time);
}

export function isFutureSlot(date: string, time: string, now: Date) {
  const current = spaNow(now);
  return isDate(date) && isSlotTime(time) && (date > current.date || (date === current.date && time > current.time));
}
