import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import { isDate } from '../booking/model.ts';
import { appointmentStatuses } from './appointments.ts';
import type { AppointmentStatus, ListedShift, ShiftAppointment } from './appointments.ts';
import type { NewShiftValues, Shift, StaffOption } from './shifts.ts';

export type ShiftWeek = { shifts: ListedShift[]; staff: StaffOption[] };
export type LeaveAppointment = ShiftAppointment & {
  code: string; replacement: StaffOption | null; reason: 'NO_STAFF' | 'IN_PROGRESS' | null;
};
export type ShiftChanges = { starts?: string; ends?: string; active?: boolean };

const path = '/admin/shifts';
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const record = (value: unknown) => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const validId = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0;
const count = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
const invalid = () => new ApiError(200, 'INVALID_RESPONSE');

export function parseShift(value: unknown): Shift {
  const row = record(value);
  if (!row || !validId(row.id) || !validId(row.staffId) || typeof row.staffName !== 'string'
    || typeof row.date !== 'string' || !isDate(row.date) || typeof row.starts !== 'string' || !time.test(row.starts)
    || typeof row.ends !== 'string' || !time.test(row.ends) || typeof row.active !== 'boolean') throw invalid();
  return { id: row.id, staffId: row.staffId, staffName: row.staffName, date: row.date, starts: row.starts, ends: row.ends, active: row.active };
}

function parseStaff(value: unknown): StaffOption {
  const row = record(value);
  if (!row || !validId(row.id) || typeof row.name !== 'string') throw invalid();
  return { id: row.id, name: row.name };
}

function parseAppointment(value: unknown): ShiftAppointment {
  const row = record(value);
  if (!row || !validId(row.id) || typeof row.serviceName !== 'string' || typeof row.customerName !== 'string'
    || typeof row.starts !== 'string' || !time.test(row.starts) || typeof row.ends !== 'string' || !time.test(row.ends)) throw invalid();
  const status = typeof row.status === 'string' && Object.hasOwn(appointmentStatuses, row.status) ? row.status as AppointmentStatus : undefined;
  return { id: row.id, starts: row.starts, ends: row.ends, customerName: row.customerName, serviceName: row.serviceName, ...(status ? { status } : {}) };
}

export function parseListedShift(value: unknown): ListedShift {
  const shift = parseShift(value), appointments = record(value)?.appointments;
  // Bad appointment data must not stop the admin from managing shifts.
  try {
    return { ...shift, appointments: Array.isArray(appointments) ? appointments.map(parseAppointment) : null };
  } catch {
    return { ...shift, appointments: null };
  }
}

function parseLeaveAppointment(value: unknown): LeaveAppointment {
  const appointment = parseAppointment(value), row = record(value);
  if (!row || typeof row.code !== 'string') throw invalid();
  const replacement = row.replacement === null ? null : parseStaff(row.replacement);
  const reason = row.reason === 'NO_STAFF' || row.reason === 'IN_PROGRESS' ? row.reason : null;
  if (!replacement === !reason) throw invalid();
  return { ...appointment, code: row.code, replacement, reason };
}

export function createShiftsApi(request: ApiRequest = apiRequest) {
  return {
    async list(from: string, to: string, staffId?: number): Promise<ShiftWeek> {
      const params = new URLSearchParams({ from, to, ...(staffId ? { staff_id: String(staffId) } : {}) });
      const data = record((await request<unknown>(`${path}?${params}`)).body.data);
      if (!data || !Array.isArray(data.shifts) || !Array.isArray(data.staff)) throw invalid();
      return { shifts: data.shifts.map(parseListedShift), staff: data.staff.map(parseStaff) };
    },
    async create({ staffIds, from, to, weekdays, starts, ends }: NewShiftValues) {
      const data = record((await request<unknown>(path, {
        method: 'POST', body: { staff_ids: staffIds, from, to, weekdays, starts, ends },
      })).body.data);
      if (!data || !count(data.created) || !count(data.skipped)) throw invalid();
      return { created: data.created, skipped: data.skipped };
    },
    async leavePlan(id: number): Promise<LeaveAppointment[]> {
      const data = record((await request<unknown>(`${path}/${id}/leave`)).body.data);
      if (!data || !Array.isArray(data.appointments)) throw invalid();
      return data.appointments.map(parseLeaveAppointment);
    },
    /** Sends back the replacements the admin saw, so the server can refuse a plan that has changed. */
    async grantLeave(id: number, appointments: LeaveAppointment[]): Promise<number> {
      const data = record((await request<unknown>(`${path}/${id}/leave`, {
        method: 'POST', body: { replacements: appointments.map(item => ({ appointment_id: item.id, staff_id: item.replacement?.id })) },
      })).body.data);
      if (!data || !count(data.moved)) throw invalid();
      return data.moved;
    },
    async update(id: number, changes: ShiftChanges) {
      return parseShift((await request<unknown>(`${path}/${id}`, { method: 'PATCH', body: changes })).body.data);
    },
  };
}

export const shiftsApi = createShiftsApi();

const messages: Record<string, string> = {
  SHIFT_OVERLAP: 'Nhân viên đã có ca trùng khoảng thời gian này.',
  SHIFT_START_TAKEN: 'Đã có ca khác bắt đầu cùng giờ trong ngày này. Hãy sửa hoặc bật lại ca đó.',
  SHIFT_HAS_APPOINTMENTS: 'Ca này đang có lịch hẹn của khách nên không thể tắt hoặc thu hẹp.',
  NO_REPLACEMENT: 'Còn lịch hẹn chưa có người thay nên chưa thể cho nghỉ. Hãy tải lại danh sách.',
  LEAVE_PLAN_CHANGED: 'Lịch hẹn vừa thay đổi. Hãy tải lại danh sách để xem người thay mới.',
  SHIFT_INACTIVE: 'Ca này đã được tắt. Vui lòng tải lại trang.',
  SHIFT_IN_PAST: 'Không thể tạo hoặc sửa ca của ngày đã qua.',
  SHIFT_NOT_FOUND: 'Ca làm việc không còn tồn tại. Vui lòng tải lại trang.',
  SHIFT_BUSY: 'Ca làm việc đang được cập nhật. Vui lòng thử lại.',
  STAFF_NOT_FOUND: 'Nhân viên không tồn tại hoặc đã bị khóa.',
  VALIDATION_ERROR: 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.',
  NETWORK_ERROR: 'Không thể kết nối đến máy chủ. Vui lòng thử lại.',
  TIMEOUT: 'Máy chủ phản hồi quá lâu. Vui lòng tải lại để kiểm tra trước khi thử lại.',
};

export function shiftErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Đã xảy ra lỗi. Vui lòng thử lại.';
  if (error.code.startsWith('CSRF_')) return 'Không xác minh được yêu cầu. Vui lòng thử lại.';
  if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (error.status === 403) return 'Bạn không có quyền truy cập lịch làm việc.';
  return messages[error.code] ?? 'Máy chủ gặp lỗi. Vui lòng thử lại sau.';
}
