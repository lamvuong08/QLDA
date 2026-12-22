import { matchCustomerOrders } from '../customer-orders/routes.ts';

const customerPages = new Set([
  '/', '/dich-vu', '/goi-lieu-trinh', '/ho-so', '/lich-hen', '/dat-lich',
  '/dat-lich/xac-nhan', '/dat-lich/thanh-cong', '/dat-lich/khung-gio-da-kin',
]);
const normalizePath = (path: string) => path.replace(/\/+$/, '') || '/';

export function isCustomerPage(pathname: string) {
  const path = normalizePath(pathname);
  return customerPages.has(path) || /^\/(dich-vu|goi-lieu-trinh|lich-hen)\/[^/]+$/.test(path) || Boolean(matchCustomerOrders(path));
}

export const customerNavigationEvent = 'an-moc:customer-navigation';

export function followCustomerLocation(href: string, replace = false) {
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin || !isCustomerPage(url.pathname)
      || !isCustomerPage(window.location.pathname) || (url.pathname === window.location.pathname && url.search === window.location.search)) return false;
  const event = new CustomEvent(customerNavigationEvent, { cancelable: true, detail: { url, replace } });
  return !window.dispatchEvent(event);
}

export function navigateCustomer(href: string, replace = false) {
  if (followCustomerLocation(href, replace)) return;
  if (replace) window.location.replace(href);
  else window.location.assign(href);
}
