import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import { getAppointment, parseAppointment } from '../booking/booking.api.ts';
import type { Appointment as ApiAppointment } from '../booking/booking.api.ts';
import { appointmentStatuses } from './model.ts';
import type { Appointment, AppointmentStatus } from './model.ts';

function toAppointment(row: ApiAppointment): Appointment {
  if (!Object.hasOwn(appointmentStatuses, row.status)) throw new ApiError(200, 'INVALID_RESPONSE');
  return {
    id: String(row.id), code: row.code, service: row.serviceName, date: row.date, time: row.time,
    endTime: row.endTime, durationMinutes: row.durationMinutes, staffName: row.staffName, price: row.price,
    status: row.status as AppointmentStatus, cancellationAllowed: row.cancellationAllowed,
  };
}

type AppointmentPage = { items: unknown[]; page: number; hasMore: boolean };
const pageLimit = 100;

export async function loadAppointments(signal: AbortSignal, request: ApiRequest = apiRequest): Promise<Appointment[]> {
  const items = new Map<string, Appointment>();
  for (let page = 1; page <= 10000; page++) {
    signal.throwIfAborted();
    const result = await request<AppointmentPage>('/appointments?page=' + page + '&limit=' + pageLimit);
    signal.throwIfAborted();
    const data = result.body.data;
    if (data?.page !== page || !Array.isArray(data.items) || typeof data.hasMore !== 'boolean'
      || (data.hasMore && data.items.length !== pageLimit)) throw new ApiError(result.status, 'INVALID_RESPONSE');
    for (const value of data.items) {
      const item = toAppointment(parseAppointment(value));
      items.set(item.id, item);
    }
    if (!data.hasMore) return [...items.values()];
  }
  throw new ApiError(200, 'INVALID_RESPONSE');
}

export async function loadAppointment(id: string, request: ApiRequest = apiRequest) {
  const item = toAppointment(await getAppointment(id, request));
  if (item.id !== id) throw new ApiError(200, 'INVALID_RESPONSE');
  return item;
}

export async function cancelAppointment(id: string, request: ApiRequest = apiRequest) {
  if (!/^[1-9]\d*$/.test(id)) throw new ApiError(404, 'NOT_FOUND');
  const result = await request<unknown>('/appointments/' + id + '/cancel', { method: 'POST', body: {} });
  const item = toAppointment(parseAppointment(result.body.data));
  if (result.status !== 200 || item.id !== id || item.status !== 'CANCELLED') {
    throw new ApiError(result.status, 'INVALID_RESPONSE');
  }
  return item;
}

export function cancellationErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'CANCELLATION_NOT_ALLOWED') return 'Lịch này không còn đủ điều kiện tự hủy. Vui lòng liên hệ An Mộc Spa.';
    if (error.status === 401 || error.code.startsWith('CSRF_')) return 'Phiên làm việc đã thay đổi. Vui lòng tải lại trang và đăng nhập nếu được yêu cầu.';
    if (error.status === 404) return 'Không tìm thấy lịch hẹn. Vui lòng tải lại danh sách.';
    if (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT') return 'Chưa nhận được kết quả hủy. Bạn có thể thử lại hoặc tải lại trang để kiểm tra trạng thái.';
  }
  return 'Chưa hủy được lịch hẹn. Vui lòng thử lại sau ít phút.';
}
