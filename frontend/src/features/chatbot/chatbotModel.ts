import type { BookingService } from '../booking/booking.api.ts';
import type { AuthSnapshot } from '../auth/auth.session.ts';

export type ChatAction =
  | { kind: 'services' | 'packages' | 'appointments' }
  | { kind: 'service' | 'booking' | 'package'; id: string };

export type ChatReply = {
  text: string;
  kind?: 'outside' | 'medical';
  actions?: ChatAction[];
  services?: BookingService[];
};

export const maxChatLength = 500;
export const welcome = 'Xin chào! Mình là trợ lý tự động của An Mộc Spa. Mình có thể giúp bạn tìm hiểu dịch vụ, gói liệu trình, giá cả và hướng dẫn đặt lịch.';
export const replyError = 'Xin lỗi, mình chưa thể phản hồi vào lúc này. Bạn vui lòng thử lại sau.';
export const suggestions = ['Tư vấn dịch vụ', 'Giá dịch vụ', 'Gói liệu trình', 'Hướng dẫn đặt lịch', 'Chính sách hủy lịch', 'Thanh toán tại spa'];

export function chatIdentity(status: AuthSnapshot['status'], user: Pick<NonNullable<AuthSnapshot['user']>, 'role' | 'user_id'> | null) {
  if (status === 'anonymous') return 'guest';
  return status === 'authenticated' && user?.role === 'CUSTOMER' ? `customer:${user.user_id}` : null;
}

export function chatMockEnabled(development: boolean, configured?: string) {
  return configured === undefined ? development : configured === 'true';
}

export function chatActionLink(action: ChatAction): { href: string; label: string } | null {
  switch (action.kind) {
    case 'services': return { href: '/dich-vu', label: 'Xem danh mục dịch vụ' };
    case 'packages': return { href: '/goi-lieu-trinh', label: 'Xem các gói liệu trình' };
    case 'appointments': return { href: '/lich-hen', label: 'Xem lịch của tôi' };
    case 'package': return isPublicPackageId(action.id)
      ? { href: packageDetailHref(action.id), label: 'Xem chi tiết gói' } : null;
    case 'service':
    case 'booking':
      if (!/^[1-9]\d*$/.test(action.id)) return null;
      return action.kind === 'service'
        ? { href: `/dich-vu/${action.id}`, label: 'Xem dịch vụ' }
        : { href: `/dat-lich?service=${action.id}`, label: 'Đặt lịch ngay' };
  }
}
import { packageDetailHref } from '../packages/packagePresentation.ts';
import { isPublicPackageId } from '../packages/packages.api.ts';
