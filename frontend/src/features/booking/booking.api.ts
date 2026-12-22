import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import { formatPrice } from '../catalog/format.ts';
import type { BookingSelection } from './model.ts';

/**
 * QLDA-95: Frontend adapter for the QLDA-30 booking API (docs/03-design/api/appointments-api.md)
 * and the QLDA-29 public catalog. IDs are the real numeric `dichvu_id`, sent as strings in URLs.
 */
// imageUrl is null when the catalog has no picture yet; serviceImage.ts picks an illustration.
export type BookingService = {
  id: string; title: string; categoryId: string; categoryLabel: string; duration: number;
  price: string; priceValue: number; imageUrl: string | null; description: string; summary: string;
};
export type AvailableSlots = { serviceId: string; date: string; durationMinutes: number; price: string; times: string[] };
export type Appointment = {
  id: number; code: string; serviceId: string; serviceName: string; staffName: string; durationMinutes: number; price: string;
  startAt: string; endAt: string; date: string; time: string; endTime: string; status: string; paymentStatus: string; cancellationAllowed: boolean;
};

const record = (value: unknown) => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const invalid = (status = 200) => new ApiError(status, 'INVALID_RESPONSE');
const positiveInt = (value: unknown) => Number.isSafeInteger(value) && Number(value) > 0;
const money = (value: unknown) => typeof value === 'string' && /^\d{1,13}(?:\.\d{1,2})?$/.test(value);
const slotTime = /^(?:[01]\d|2[0-3]):(?:00|30)$/;
// The API always returns Vietnam local time with a +07:00 offset.
const localDateTime = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}):\d{2}\+07:00$/;

export function parseService(value: unknown): BookingService {
  const row = record(value);
  if (!row || !positiveInt(row.dichvu_id) || !positiveInt(row.danhmuc_id) || typeof row.ten_dich_vu !== 'string' || typeof row.ten_danh_muc !== 'string'
    || !money(row.don_gia) || !positiveInt(row.thoi_luong)) throw invalid();
  const description = typeof row.mo_ta_ngan === 'string' ? row.mo_ta_ngan : '';
  const priceValue = Number(row.don_gia);
  return {
    id: String(row.dichvu_id), title: row.ten_dich_vu, categoryId: String(row.danhmuc_id),
    categoryLabel: row.ten_danh_muc, duration: Number(row.thoi_luong), price: formatPrice(priceValue), priceValue,
    imageUrl: typeof row.hinh_anh === 'string' && /^https?:\/\//.test(row.hinh_anh) ? row.hinh_anh : null,
    description, summary: typeof row.mo_ta_chi_tiet === 'string' ? row.mo_ta_chi_tiet : description,
  };
}

/** Bookable single services, sorted by name. */
export async function listBookableServices(request: ApiRequest = apiRequest, signal?: AbortSignal) {
  const services = new Map<string, BookingService>();
  for (let page = 1; page <= 10000; page++) {
    signal?.throwIfAborted();
    const path = '/services?limit=100&sort_by=name&sort_order=asc' + (page > 1 ? `&page=${page}` : '');
    const result = await request<unknown>(path, signal ? { signal } : undefined);
    const pagination = record(record(result.body)?.pagination);
    if (!Array.isArray(result.body.data) || pagination?.page !== page || !Number.isInteger(pagination.total_pages)
      || Number(pagination.total_pages) < 0) throw invalid(result.status);
    for (const row of result.body.data) {
      const service = parseService(row);
      services.set(service.id, service);
    }
    if (page >= Number(pagination.total_pages)) return [...services.values()];
  }
  throw invalid();
}

export async function getBookableService(id: string, request: ApiRequest = apiRequest) {
  if (!/^\d+$/.test(id)) throw new ApiError(400, 'VALIDATION_ERROR');
  return parseService((await request<unknown>(`/services/${id}`)).body.data);
}

export async function getAvailableSlots(serviceId: string, date: string, request: ApiRequest = apiRequest): Promise<AvailableSlots> {
  if (!/^\d+$/.test(serviceId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ApiError(400, 'VALIDATION_ERROR');
  const data = record((await request<unknown>(`/services/${serviceId}/available-slots?date=${date}`)).body.data);
  if (!data || !positiveInt(data.durationMinutes) || !money(data.price) || !Array.isArray(data.slots)) throw invalid();
  const times = data.slots.map(slot => {
    const time = record(slot)?.time;
    if (typeof time !== 'string' || !slotTime.test(time)) throw invalid();
    return time;
  });
  return { serviceId, date, durationMinutes: Number(data.durationMinutes), price: formatPrice(Number(data.price)), times: [...new Set(times)].sort() };
}

export function parseAppointment(value: unknown): Appointment {
  const row = record(value);
  const start = typeof row?.startAt === 'string' ? localDateTime.exec(row.startAt) : null;
  const end = typeof row?.endAt === 'string' ? localDateTime.exec(row.endAt) : null;
  if (!row || !positiveInt(row.id) || typeof row.code !== 'string' || !positiveInt(row.serviceId) || typeof row.serviceName !== 'string'
    || typeof row.staffName !== 'string' || !positiveInt(row.durationMinutes) || !money(row.price) || !start || !end
    || typeof row.status !== 'string' || typeof row.paymentStatus !== 'string') throw invalid();
  return {
    id: Number(row.id), code: row.code, serviceId: String(row.serviceId), serviceName: row.serviceName, staffName: row.staffName,
    durationMinutes: Number(row.durationMinutes), price: formatPrice(Number(row.price)), startAt: String(row.startAt), endAt: String(row.endAt),
    date: start[1], time: start[2], endTime: end[2], status: row.status, paymentStatus: row.paymentStatus, cancellationAllowed: row.cancellationAllowed === true,
  };
}

/** POST /appointments as the signed-in CUSTOMER. Reusing `key` makes a retry return the same appointment. */
export async function createAppointment(selection: BookingSelection, key: string, request: ApiRequest = apiRequest) {
  const result = await request<unknown>('/appointments', {
    method: 'POST', headers: { 'Idempotency-Key': key },
    body: { serviceId: Number(selection.serviceId), date: selection.date, time: selection.time },
  });
  if (result.status !== 201 && result.status !== 200) throw invalid(result.status);
  return parseAppointment(result.body.data);
}

export async function getAppointment(id: string, request: ApiRequest = apiRequest) {
  if (!/^\d+$/.test(id)) throw new ApiError(404, 'NOT_FOUND');
  return parseAppointment((await request<unknown>(`/appointments/${id}`)).body.data);
}

// One idempotency key per selection: a retry after a timeout or reload reuses it, a new choice gets a new key.
export const bookingKeyStorage = 'an-moc:booking-idempotency:v1';
const selectionId = (s: BookingSelection) => `${s.serviceId}|${s.date}|${s.time}`;

export function bookingKey(storage: Pick<Storage, 'getItem' | 'setItem'>, selection: BookingSelection, newKey: () => string = () => crypto.randomUUID()) {
  try {
    const saved = record(JSON.parse(storage.getItem(bookingKeyStorage) ?? 'null'));
    if (saved?.selection === selectionId(selection) && typeof saved.key === 'string' && /^[0-9a-f-]{36}$/i.test(saved.key)) return saved.key;
  } catch { /* Unreadable storage: fall through to a fresh key. */ }
  const key = newKey();
  try { storage.setItem(bookingKeyStorage, JSON.stringify({ selection: selectionId(selection), key })); } catch { /* Still usable for this attempt. */ }
  return key;
}

export function clearBookingKey(storage: Pick<Storage, 'removeItem'>) {
  try { storage.removeItem(bookingKeyStorage); } catch { /* Nothing to clear. */ }
}

const messages: Record<string, string> = {
  CUSTOMER_SCHEDULE_CONFLICT: 'Bạn đã có lịch hẹn khác trùng khung giờ này. Vui lòng chọn giờ khác.',
  BOOKING_BUSY: 'Lịch đang được cập nhật. Vui lòng bấm Xác nhận lại sau vài giây.',
  IDEMPOTENCY_KEY_CONFLICT: 'Yêu cầu đặt lịch trước đó chưa hoàn tất. Vui lòng bấm Xác nhận lại.',
  VALIDATION_ERROR: 'Khung giờ đã qua hoặc không hợp lệ. Vui lòng quay lại chọn ngày và giờ khác.',
  NOT_FOUND: 'Dịch vụ không còn được kinh doanh. Vui lòng chọn dịch vụ khác.',
  RATE_LIMITED: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  TIMEOUT: 'Máy chủ phản hồi quá lâu. Vui lòng bấm Xác nhận lại; lịch sẽ không bị tạo hai lần.',
  NETWORK_ERROR: 'Không kết nối được máy chủ. Vui lòng kiểm tra kết nối rồi bấm Xác nhận lại.',
};

/** User-facing Vietnamese message; never shows server diagnostics. */
export function bookingErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Đã có lỗi xảy ra. Vui lòng thử lại.';
  if (error.code.startsWith('CSRF_')) return 'Phiên làm việc đã thay đổi. Vui lòng tải lại trang rồi thử lại.';
  if (error.status === 403) return 'Chỉ tài khoản khách hàng mới đặt lịch được.';
  return messages[error.code] ?? 'Đã có lỗi xảy ra. Vui lòng thử lại.';
}
