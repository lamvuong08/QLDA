import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { HomePage } from './pages/HomePage';
import { ServicesPage } from './pages/ServicesPage';
import { ServiceDetailPage } from './pages/ServiceDetailPage';
import { TreatmentPackagesPage } from './pages/TreatmentPackagesPage';
import { TreatmentPackageDetailPage } from './pages/TreatmentPackageDetailPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProtectedRoute } from './features/auth/ProtectedRoute';
import { ProfileGate } from './features/auth/ProfileGate';
import { AdminAccountsPage } from './pages/AdminAccountsPage';
import { BookingConfirmationPage } from './pages/BookingConfirmationPage';
import { BookingSuccessPage, BookingConflictPage } from './pages/BookingResultPage';
import { AppointmentsPage, AppointmentDetailPage } from './pages/AppointmentsPage';
import { matchStaffOrders } from './features/staff-orders/routes';
import { matchStaffSessions } from './features/staff-sessions/routes';
import { matchAdminCatalog } from './features/admin-catalog/routes';
import { matchAdminOrders } from './features/admin-orders/routes';
import { matchCustomerOrders } from './features/customer-orders/routes';
import { ChatbotSession } from './features/chatbot/ChatbotSession';
import { customerNavigationEvent } from './features/chatbot/customerNavigation';
import { useAuth } from './context/AuthContext';
import { chatIdentity } from './features/chatbot/chatbotModel';
import { adminAppointmentsPath } from './features/admin-appointments/routes';
import { adminChatbotPath } from './features/admin-chatbot/routes';
import { adminReportsPath } from './features/admin-reports/routes';
import { adminShiftsPath } from './features/admin-shifts/routes';
import { staffShiftsPath } from './features/staff-shifts/routes';
import { staffAppointmentsPath } from './features/staff-appointments/routes';

const BookingPage = lazy(() => import('./pages/BookingPage').then(module => ({ default: module.BookingPage })));
const StaffDashboardPage = lazy(() => import('./pages/StaffDashboardPage'));
const StaffOrdersPage = lazy(() => import('./pages/StaffOrdersPage'));
const StaffSessionsPage = lazy(() => import('./pages/StaffSessionsPage'));
const StaffShiftsPage = lazy(() => import('./pages/StaffShiftsPage'));
const StaffAppointmentsPage = lazy(() => import('./pages/StaffAppointmentsPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const AdminAppointmentsPage = lazy(() => import('./pages/AdminAppointmentsPage'));
const AdminOrdersPage = lazy(() => import('./pages/AdminOrdersPage'));
const AdminCatalogPage = lazy(() => import('./pages/AdminCatalogPage'));
const AdminChatbotPage = lazy(() => import('./pages/AdminChatbotPage'));
const AdminReportsPage = lazy(() => import('./pages/AdminReportsPage'));
const AdminShiftsPage = lazy(() => import('./pages/AdminShiftsPage'));
const CustomerOrdersPage = lazy(() => import('./pages/CustomerOrdersPage'));

const routeLocation = () => window.location.pathname + window.location.search;

export function App() {
  const { status, user } = useAuth();
  const eligible = chatIdentity(status, user) !== null;
  const [location, setLocation] = useState(routeLocation);
  const destination = useRef<URL | null>(null);
  useLayoutEffect(() => {
    const restore = () => flushSync(() => setLocation(routeLocation()));
    const navigate = (event: Event) => {
      if (!eligible) return;
      const { url, replace } = (event as CustomEvent<{ url: URL; replace: boolean }>).detail;
      if (replace) window.history.replaceState(null, '', url);
      else window.history.pushState(null, '', url);
      event.preventDefault();
      destination.current = url;
      setLocation(routeLocation());
    };
    window.addEventListener('popstate', restore);
    window.addEventListener(customerNavigationEvent, navigate);
    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener(customerNavigationEvent, navigate);
    };
  }, [eligible]);

  useLayoutEffect(() => {
    const target = destination.current;
    if (!target) return;
    destination.current = null;
    // Order details also handle hash targets after their data loads.
    if (target.hash) document.getElementById(target.hash.slice(1))?.scrollIntoView();
    else {
      window.scrollTo({ top: 0, behavior: 'instant' });
      const main = document.getElementById('main-content');
      if (main) {
        main.tabIndex = -1;
        main.focus({ preventScroll: true });
      }
    }
  }, [location]);

  return <ChatbotSession><RouteContent key={location} /></ChatbotSession>;
}

function RouteContent() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return <HomePage />;
  if (path === '/dang-nhap') return <LoginPage />;
  if (path === '/dang-ky') return <RegisterPage />;
  if (path === '/quen-mat-khau') return <ForgotPasswordPage />;
  if (path === '/reset-password') return <ResetPasswordPage />;
  if (path === '/nhan-vien') return <ProtectedRoute roles={['STAFF']}>{user => (
    <Suspense fallback={<p role="status">Đang tải tổng quan…</p>}><StaffDashboardPage key={user.user_id} user={user} /></Suspense>
  )}</ProtectedRoute>;
  if (path === staffAppointmentsPath) return <ProtectedRoute roles={['STAFF']}>{user => (
    <Suspense fallback={<p role="status">Đang tải lịch hẹn…</p>}><StaffAppointmentsPage key={user.user_id} user={user} /></Suspense>
  )}</ProtectedRoute>;
  if (path === staffShiftsPath) return <ProtectedRoute roles={['STAFF']}>{user => (
    <Suspense fallback={<p role="status">Đang tải lịch làm việc…</p>}><StaffShiftsPage key={user.user_id} user={user} /></Suspense>
  )}</ProtectedRoute>;
  const staffOrderRoute = matchStaffOrders(path);
  if (staffOrderRoute) return <ProtectedRoute roles={['STAFF']}>{user => (
    <Suspense fallback={<p role="status">Đang tải đơn hàng…</p>}><StaffOrdersPage key={user.user_id} route={staffOrderRoute} user={user} /></Suspense>
  )}</ProtectedRoute>;
  const staffSessionRoute = matchStaffSessions(path);
  if (staffSessionRoute) return <ProtectedRoute roles={['STAFF']}>{user => (
    <Suspense fallback={<p role="status">Đang tải buổi liệu trình…</p>}><StaffSessionsPage key={user.user_id} route={staffSessionRoute} user={user} /></Suspense>
  )}</ProtectedRoute>;
  if (path === '/quan-tri') return <ProtectedRoute roles={['ADMIN']}>{user => (
    <Suspense fallback={<p role="status">Đang tải tổng quan…</p>}><AdminDashboardPage key={user.user_id} user={user} /></Suspense>
  )}</ProtectedRoute>;
  if (path === '/quan-tri/tai-khoan') return <ProtectedRoute roles={['ADMIN']}>{user => <AdminAccountsPage key={user.user_id} />}</ProtectedRoute>;
  if (path === adminAppointmentsPath) return <ProtectedRoute roles={['ADMIN']}>{user => (
    <Suspense fallback={<p role="status">Đang tải lịch hẹn…</p>}><AdminAppointmentsPage key={user.user_id} /></Suspense>
  )}</ProtectedRoute>;
  if (path === adminChatbotPath) return <ProtectedRoute roles={['ADMIN']}>{user => (
    <Suspense fallback={<p role="status">Đang tải trang Trợ lý An Mộc…</p>}><AdminChatbotPage key={user.user_id} /></Suspense>
  )}</ProtectedRoute>;
  if (path === adminShiftsPath) return <ProtectedRoute roles={['ADMIN']}>{user => (
    <Suspense fallback={<p role="status">Đang tải lịch làm việc…</p>}><AdminShiftsPage key={user.user_id} /></Suspense>
  )}</ProtectedRoute>;
  if (path === adminReportsPath) return <ProtectedRoute roles={['ADMIN']}>{user => (
    <Suspense fallback={<p role="status">Đang tải báo cáo…</p>}><AdminReportsPage key={user.user_id} /></Suspense>
  )}</ProtectedRoute>;
  const adminOrderRoute = matchAdminOrders(path);
  if (adminOrderRoute) return <ProtectedRoute roles={['ADMIN']}>{user => (
    <Suspense fallback={<p role="status">Đang tải đơn hàng…</p>}><AdminOrdersPage key={user.user_id} route={adminOrderRoute} /></Suspense>
  )}</ProtectedRoute>;
  const adminCatalogSection = matchAdminCatalog(path);
  if (adminCatalogSection) return <ProtectedRoute roles={['ADMIN']}>{user => (
    <Suspense fallback={<p role="status">Đang tải danh mục…</p>}>
      <AdminCatalogPage key={adminCatalogSection + ':' + user.user_id} section={adminCatalogSection} />
    </Suspense>
  )}</ProtectedRoute>;
  if (path === '/ho-so') return <ProfileGate />;
  const customerOrdersRoute = matchCustomerOrders(path);
  if (customerOrdersRoute) return <ProtectedRoute roles={['CUSTOMER']}>{user => (
    <Suspense fallback={<p role="status">Đang tải đơn hàng…</p>}>
      <CustomerOrdersPage key={user.user_id} user={user} route={customerOrdersRoute} />
    </Suspense>
  )}</ProtectedRoute>;
  if (path === '/lich-hen') return <ProtectedRoute roles={['CUSTOMER']}>{user => <AppointmentsPage key={user.user_id} />}</ProtectedRoute>;
  const appointmentMatch = /^\/lich-hen\/([^/]+)$/.exec(path);
  if (appointmentMatch) return <ProtectedRoute roles={['CUSTOMER']}>{user => <AppointmentDetailPage key={user.user_id + ':' + appointmentMatch[1]} id={appointmentMatch[1]} />}</ProtectedRoute>;
  if (path === '/dat-lich') return <Suspense fallback={<p role="status">Đang tải lịch hẹn…</p>}><BookingPage /></Suspense>;
  if (path === '/dat-lich/xac-nhan') return <BookingConfirmationPage />;
  if (path === '/dat-lich/thanh-cong') return <BookingSuccessPage />;
  if (path === '/dat-lich/khung-gio-da-kin') return <BookingConflictPage />;
  if (path === '/dich-vu') return <ServicesPage />;
  if (path === '/goi-lieu-trinh') return <TreatmentPackagesPage />;
  const packageMatch = /^\/goi-lieu-trinh\/([^/]+)$/.exec(path);
  if (packageMatch) return <TreatmentPackageDetailPage key={packageMatch[1]} id={packageMatch[1]} />;
  const match = /^\/dich-vu\/([^/]+)$/.exec(path);
  if (match) return <ServiceDetailPage key={match[1]} serviceId={match[1]} />;
  return <NotFoundPage />;
}
