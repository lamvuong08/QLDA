export const ROLES = Object.freeze({
  CUSTOMER: 'CUSTOMER',
  STAFF: 'STAFF',
  ADMIN: 'ADMIN',
});

export const ORDER_STATUS = Object.freeze({
  PENDING: 'PENDING', // cho thanh toan tai quay
  CONFIRMED: 'CONFIRMED', // da thu du tien
  CANCELLED: 'CANCELLED',
});

export const PAYMENT_METHODS = Object.freeze(['CASH', 'TRANSFER']);

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 50;

export const CODE_PREFIX = Object.freeze({
  ORDER: 'DH',
  PAYMENT: 'TT',
});

export const ORDER_CANCELLED_APPOINTMENT_REASON = 'Đơn hàng đã bị hủy';
