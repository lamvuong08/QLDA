import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import { appointmentStatuses } from '../admin-shifts/appointments.ts';
import type { AppointmentStatus } from '../admin-shifts/appointments.ts';
import { isDate } from '../booking/model.ts';
import { orderStatusLabels } from '../orders/orders.api.ts';
import type { OrderStatus } from '../orders/orders.api.ts';

export const staffPaymentStatuses = {
  UNPAID: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
} as const;

export type StaffPaymentStatus = keyof typeof staffPaymentStatuses;
export type StaffTransitionStatus = 'CHECKED_IN' | 'IN_SERVICE' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED';

export type StaffAppointmentRecord = {
  id: number;
  code: string;
  status: AppointmentStatus;
  staffId: number;
  staffName: string;
  customerName: string;
  startAt: string;
  endAt: string;
  date: string;
  starts: string;
  ends: string;
  lineId: number;
  packageId: number | null;
  serviceId: number;
  itemName: string;
  serviceName: string;
  orderId: number;
  orderCode: string;
  orderStatus: OrderStatus;
  paymentStatus: StaffPaymentStatus;
};

export type StaffAppointmentDetail = StaffAppointmentRecord & {
  note: string | null;
  cancellationReason: string | null;
  completedBy: number | null;
  totalSessions: number;
};

export type StaffAppointmentsQuery = {
  status?: AppointmentStatus;
  orderId?: number;
  signal?: AbortSignal;
};

const maxId = 2_147_483_647;
const pageLimit = 100;
const maxPages = 10_000;
const maxSpanDays = 30; // 31 days inclusive
const localDateTimePattern = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}):(\d{2})\+07:00$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const nonCancelTransitions = new Set<StaffTransitionStatus>(['CHECKED_IN', 'IN_SERVICE', 'COMPLETED', 'NO_SHOW']);

const invalid = (status = 200) => new ApiError(status, 'INVALID_RESPONSE');
const validationError = () => new ApiError(400, 'VALIDATION_ERROR');

export function isStaffEntityId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= maxId;
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && uuidPattern.test(value);
}

export function isValidStaffDateRange(from: string, to: string) {
  if (!isDate(from) || !isDate(to) || from < '1000-01-01' || to > '9999-12-30' || from > to) return false;
  const diffDays = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
  return Number.isFinite(diffDays) && diffDays >= 0 && diffDays <= maxSpanDays;
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
}

function positiveId(value: unknown): number {
  if (!isStaffEntityId(value)) throw invalid();
  return value;
}

function nullablePositiveId(value: unknown): number | null {
  if (value === null) return null;
  return positiveId(value);
}

function text(value: unknown): string {
  if (typeof value !== 'string') throw invalid();
  return value;
}

function nullableText(value: unknown): string | null {
  if (value === null) return null;
  return text(value);
}

function enumValue<T extends string>(value: unknown, allowed: Record<T, unknown>): T {
  if (typeof value !== 'string' || !Object.hasOwn(allowed, value)) throw invalid();
  return value as T;
}

function parseApiTimestamp(value: unknown) {
  const raw = text(value);
  const match = localDateTimePattern.exec(raw);
  if (!match || !isDate(match[1])) throw invalid();
  const [hour, minute] = match[2].split(':').map(Number);
  const second = Number(match[3]);
  if (hour > 23 || minute > 59 || second > 59 || !Number.isFinite(Date.parse(raw))) throw invalid();
  return { raw, date: match[1], time: match[2] };
}

export function parseStaffAppointment(value: unknown): StaffAppointmentRecord {
  const row = record(value);
  const start = parseApiTimestamp(row.startAt);
  const end = parseApiTimestamp(row.endAt);
  if (end.raw < start.raw) throw invalid();
  const itemName = text(row.itemName);
  const code = text(row.code);
  const orderCode = text(row.orderCode);
  const staffName = text(row.staffName);
  const customerName = text(row.customerName);
  if (!code.trim() || !orderCode.trim() || !itemName.trim()) throw invalid();
  return {
    id: positiveId(row.id),
    code,
    status: enumValue(row.status, appointmentStatuses),
    staffId: positiveId(row.staffId),
    staffName,
    customerName,
    startAt: start.raw,
    endAt: end.raw,
    date: start.date,
    starts: start.time,
    ends: end.time,
    lineId: positiveId(row.lineId),
    packageId: nullablePositiveId(row.packageId),
    serviceId: positiveId(row.serviceId),
    itemName,
    serviceName: itemName,
    orderId: positiveId(row.orderId),
    orderCode,
    orderStatus: enumValue(row.orderStatus, orderStatusLabels),
    paymentStatus: enumValue(row.paymentStatus, staffPaymentStatuses),
  };
}

export function parseStaffAppointmentDetail(value: unknown): StaffAppointmentDetail {
  const row = record(value);
  return {
    ...parseStaffAppointment(row),
    note: nullableText(row.note),
    cancellationReason: nullableText(row.cancellationReason),
    completedBy: nullablePositiveId(row.completedBy),
    totalSessions: positiveId(row.totalSessions),
  };
}

export function createStaffAppointmentsApi(request: ApiRequest = apiRequest) {
  return {
    async list(from: string, to: string, options: StaffAppointmentsQuery = {}): Promise<StaffAppointmentRecord[]> {
      if (!isValidStaffDateRange(from, to)) throw validationError();
      if (options.status !== undefined && !Object.hasOwn(appointmentStatuses, options.status)) throw validationError();
      if (options.orderId !== undefined && !isStaffEntityId(options.orderId)) throw validationError();

      const seen = new Map<number, StaffAppointmentRecord>();
      for (let page = 1; page <= maxPages; page++) {
        options.signal?.throwIfAborted();
        const params = new URLSearchParams({
          from,
          to,
          page: String(page),
          limit: String(pageLimit),
        });
        if (options.status) params.set('status', options.status);
        if (options.orderId !== undefined) params.set('orderId', String(options.orderId));

        const { status, body } = await request<unknown>(
          `/staff/appointments?${params}`,
          options.signal ? { signal: options.signal } : undefined,
        );
        if (!Array.isArray(body.data) || body.data.length > pageLimit) throw invalid(status);
        for (const entry of body.data) {
          const parsed = parseStaffAppointment(entry);
          seen.set(parsed.id, parsed);
        }
        if (body.data.length < pageLimit) return [...seen.values()];
      }
      throw invalid();
    },

    async detail(id: number, signal?: AbortSignal): Promise<StaffAppointmentDetail> {
      if (!isStaffEntityId(id)) throw new ApiError(404, 'NOT_FOUND');
      const { body } = await request<unknown>(`/staff/appointments/${id}`, signal ? { signal } : undefined);
      const parsed = parseStaffAppointmentDetail(body.data);
      if (parsed.id !== id) throw invalid();
      return parsed;
    },

    async changeStatus(id: number, status: StaffTransitionStatus, reason?: string): Promise<StaffAppointmentDetail> {
      if (!isStaffEntityId(id)) throw validationError();
      let payload: { status: StaffTransitionStatus; reason?: string };
      if (status === 'CANCELLED') {
        const trimmed = (reason ?? '').trim();
        if (trimmed.length < 1 || trimmed.length > 500) throw validationError();
        payload = { status: 'CANCELLED', reason: trimmed };
      } else if (nonCancelTransitions.has(status)) {
        payload = { status };
      } else {
        throw validationError();
      }
      const { body } = await request<unknown>(`/staff/appointments/${id}/status`, {
        method: 'PATCH',
        body: payload,
      });
      const parsed = parseStaffAppointmentDetail(body.data);
      if (parsed.id !== id) throw invalid();
      return parsed;
    },

    async startSession(orderId: number, lineId: number, key: string): Promise<StaffAppointmentDetail> {
      if (!isStaffEntityId(orderId) || !isStaffEntityId(lineId) || !isUuid(key)) throw validationError();
      const result = await request<unknown>(`/staff/orders/${orderId}/sessions`, {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body: { lineId },
      });
      if (result.status !== 200 && result.status !== 201) throw invalid(result.status);
      const parsed = parseStaffAppointmentDetail(result.body.data);
      if (parsed.orderId !== orderId || parsed.lineId !== lineId) throw invalid(result.status);
      return parsed;
    },

    async completeSession(orderId: number, appointmentId: number): Promise<StaffAppointmentDetail> {
      if (!isStaffEntityId(orderId) || !isStaffEntityId(appointmentId)) throw validationError();
      const { body } = await request<unknown>(`/staff/orders/${orderId}/sessions/${appointmentId}/complete`, {
        method: 'POST',
        body: {},
      });
      const parsed = parseStaffAppointmentDetail(body.data);
      if (parsed.id !== appointmentId || parsed.orderId !== orderId) throw invalid();
      return parsed;
    },
  };
}

export const staffAppointmentsApi = createStaffAppointmentsApi();

export const staffConflictMessages = {
  INVALID_TRANSITION: 'Trạng thái lịch hẹn hoặc đơn hàng đã thay đổi, không thể thực hiện thao tác này.',
  CHECK_IN_TIME: 'Chỉ được tiếp nhận khách đúng ngày hẹn và trước giờ kết thúc lịch.',
  TOO_EARLY: 'Chưa kết thúc khung giờ hẹn nên chưa thể đánh dấu khách không đến.',
  SERVICE_TIME: 'Chỉ có thể thực hiện trong khung giờ hẹn hợp lệ sau khi đã tiếp nhận.',
  PAID_ORDER: 'Đơn dịch vụ lẻ đã thu tiền nên không thể hủy lịch trực tiếp.',
  PAYMENT_REQUIRED: 'Đơn hàng chưa thanh toán đủ. Vui lòng thu tiền trước khi thực hiện dịch vụ.',
  PACKAGE_INACTIVE: 'Gói liệu trình chưa kích hoạt hoặc buổi thực hiện nằm ngoài thời hạn gói.',
  PACKAGE_EXHAUSTED: 'Gói liệu trình không còn buổi khả dụng.',
  SERVICE_BUSY: 'Nhân viên hoặc khách hàng đang thực hiện một dịch vụ khác.',
  SHARED_ORDER: 'Đơn hàng có nhiều hạng mục hoặc nhiều lịch hẹn nên không thể hủy kèm tự động.',
  BOOKING_BUSY: 'Lịch hẹn đang được cập nhật bởi thao tác khác. Vui lòng thử lại.',
  ACCOUNT_UNAVAILABLE: 'Tài khoản nhân viên hoặc khách hàng hiện không khả dụng.',
  SLOT_UNAVAILABLE: 'Thời lượng buổi nằm ngoài ca làm việc của nhân viên hoặc bị trùng lịch khác.',
  IDEMPOTENCY_KEY_CONFLICT: 'Mã yêu cầu đã được sử dụng cho buổi khác. Vui lòng đóng hộp thoại và mở lại.',
} as const;

export type StaffConflictCode = keyof typeof staffConflictMessages;

export function isUncertainWriteError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return error.status === 0 || error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT';
}

export function staffAppointmentErrorMessage(error: unknown, options: { isAdmin?: boolean } = {}): string {
  if (error instanceof ApiError) {
    if (error.code.startsWith('CSRF_')) return 'Phiên làm việc đã thay đổi. Vui lòng tải lại trang rồi thử lại.';
    if (error.code === 'TIMEOUT') return 'Máy chủ phản hồi quá lâu. Vui lòng tải lại dữ liệu để kiểm tra kết quả trước khi thử lại.';
    if (error.code === 'NETWORK_ERROR') return 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng và tải lại dữ liệu trước khi thử lại.';
    if (Object.hasOwn(staffConflictMessages, error.code)) {
      return staffConflictMessages[error.code as StaffConflictCode];
    }
    if (error.status === 400) return 'Dữ liệu gửi đi chưa hợp lệ. Vui lòng kiểm tra lại.';
    if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (error.status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
    if (error.status === 404) {
      return options.isAdmin
        ? 'Không tìm thấy lịch hẹn yêu cầu.'
        : 'Không tìm thấy lịch hẹn hoặc lịch không thuộc quyền phụ trách của bạn.';
    }
    if (error.status === 409) return 'Trạng thái dữ liệu đã thay đổi trên máy chủ. Đã tải lại thông tin mới nhất.';
    if (error.status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.';
  }
  return 'Chưa thể xử lý yêu cầu lúc này. Vui lòng thử lại sau.';
}
