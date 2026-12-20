// QLDA-52: order data as the screens use it, mapped from the order API (QLDA-32/20/21/51/52).
export type CounterCustomer = { id: number; fullName: string; email: string; phone: string };
export type PaymentMethod = 'CASH' | 'TRANSFER';
/** The API stores CONFIRMED (fully paid); the screens show it as PAID ("Đã thanh toán"). */
export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED';
export type EmailStatus = 'SENT' | 'FAILED' | 'DISABLED' | 'NOT_APPLICABLE';

export type OrderItem = {
  name: string;
  isPackage: boolean;
  sessions: number;
  priceValue: number;
  minutesPerSession: number;
  serviceId: string;
  serviceName: string;
  /** Session tracking, computed by the API from appointments: used = COMPLETED, booked = upcoming. */
  usedSessions: number;
  bookedSessions: number;
  remainingSessions: number;
  activatedAt: string | null;
  expiresAt: string | null;
};

export type CounterOrder = {
  /** Numeric donhang_id as a string, used in URLs. */
  id: string;
  /** Display code, e.g. DH20261220-04AC73. */
  code: string;
  customer: CounterCustomer;
  item: OrderItem;
  totalValue: number;
  createdAt: string;
  status: OrderStatus;
  payment: { method: PaymentMethod; recordedAt: string; code: string } | null;
  emailStatus?: EmailStatus;
};

export const orderStatusLabels: Record<OrderStatus, string> = { PENDING: 'Chờ thanh toán', PAID: 'Đã thanh toán', CANCELLED: 'Đã hủy' };
export const paymentMethodLabels: Record<PaymentMethod, string> = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản tại quầy' };
export const emailStatusMessages: Record<EmailStatus, string> = {
  SENT: 'Đã gửi email xác nhận mua gói cho khách.',
  FAILED: 'Chưa gửi được email xác nhận cho khách; thanh toán vẫn đã được ghi nhận.',
  DISABLED: 'Hệ thống đang tắt gửi email nên khách chưa nhận email xác nhận.',
  NOT_APPLICABLE: '',
};
