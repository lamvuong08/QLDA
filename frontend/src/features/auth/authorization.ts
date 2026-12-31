import type { UserRole } from './auth.api.ts';
import { matchStaffOrders } from '../staff-orders/routes.ts';
import { matchStaffSessions } from '../staff-sessions/routes.ts';
import { matchAdminCatalog } from '../admin-catalog/routes.ts';
import { matchAdminOrders } from '../admin-orders/routes.ts';
import { matchCustomerOrders } from '../customer-orders/routes.ts';
import { adminAppointmentsPath } from '../admin-appointments/routes.ts';
import { adminChatbotPath } from '../admin-chatbot/routes.ts';
import { adminReportsPath } from '../admin-reports/routes.ts';
import { adminShiftsPath } from '../admin-shifts/routes.ts';
import { staffShiftsPath } from '../staff-shifts/routes.ts';
import { staffAppointmentsPath } from '../staff-appointments/routes.ts';

export const roleHome = (role: UserRole) => role === 'ADMIN' ? '/quan-tri' : role === 'STAFF' ? '/nhan-vien' : '/ho-so';
export const canAccess = (role: UserRole, allowed?: readonly UserRole[]) => !allowed || allowed.includes(role);

export function loginDestination(next: string | null, role: UserRole) {
  const fallback = role === 'ADMIN' ? '/quan-tri/tai-khoan' : roleHome(role);
  if (!next || !next.startsWith('/') || next.startsWith('//') || [...next].some(c => c === String.fromCharCode(92) || c.charCodeAt(0) <= 32)) return fallback;
  const url = new URL(next, 'https://spa.invalid');
  if (url.origin !== 'https://spa.invalid') return fallback;
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/quan-tri' && role !== 'ADMIN') return fallback;
  if (path === '/quan-tri/tai-khoan' || path === adminAppointmentsPath || path === adminChatbotPath || path === adminShiftsPath || path === adminReportsPath || matchAdminCatalog(path) || matchAdminOrders(path)) return role === 'ADMIN' ? path + url.search : fallback;
  if (path === '/nhan-vien' && role !== 'STAFF') return fallback;
  if (path === staffShiftsPath || path === staffAppointmentsPath || matchStaffOrders(path) || matchStaffSessions(path)) return role === 'STAFF' ? path + url.search : fallback;
  if (matchCustomerOrders(path)) return role === 'CUSTOMER' ? path + url.search : fallback;
  if (path === '/lich-hen' || /^\/lich-hen\/[1-9]\d*$/.test(path)) return role === 'CUSTOMER' ? path + url.search : fallback;
  if (!['/', '/ho-so', '/nhan-vien', '/quan-tri', '/dich-vu', '/goi-lieu-trinh', '/dat-lich', '/dat-lich/xac-nhan'].includes(path) && !/^\/(?:dich-vu|goi-lieu-trinh)\/[^/]+$/.test(path)) return fallback;
  return path + url.search;
}

export function accountNavigation(role?: UserRole): { href: string; label: string }[] {
  const profile = { href: '/ho-so', label: 'Hồ sơ của tôi' };
  if (role === 'STAFF') return [{ href: '/nhan-vien', label: 'Khu vực nhân viên' }, profile];
  if (role === 'ADMIN') return [{ href: '/quan-tri', label: 'Khu vực quản trị' }, profile];
  return role === 'CUSTOMER' ? [profile] : [{ href: '/dang-nhap', label: 'Đăng nhập' }];
}
