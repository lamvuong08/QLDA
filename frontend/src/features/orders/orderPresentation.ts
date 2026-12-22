import { ApiError } from '../../services/apiClient.ts';
import type { Order } from './orders.api.ts';

const currency = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const localDateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

export function displayOrderCode({ id, code }: Pick<Order, 'id' | 'code'>) {
  return code.startsWith('DH-B-') ? `DH-B-${String(id).padStart(6, '0')}` : code;
}

export function formatOrderPrice(amount: string) {
  return `${currency.format(Number(amount))} đ`;
}

export function formatOrderDate(value: string) {
  return localDateTime.format(new Date(value));
}

export function orderErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code.startsWith('CSRF_')) return 'Phiên làm việc đã thay đổi. Vui lòng tải lại trang.';
    if (error.code === 'TIMEOUT') return 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.';
    if (error.code === 'NETWORK_ERROR') return 'Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối.';
    if (error.status === 400) return 'Thông tin gửi đi không hợp lệ. Vui lòng kiểm tra lại.';
    if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (error.status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
    if (error.status === 404) return 'Không tìm thấy dữ liệu hoặc bạn không có quyền xem.';
    if (error.status === 409) return 'Trạng thái đơn đã thay đổi. Vui lòng kiểm tra lại.';
    if (error.status === 429) return 'Có quá nhiều yêu cầu. Vui lòng thử lại sau.';
  }
  return 'Chưa thể xử lý yêu cầu. Vui lòng thử lại sau.';
}
