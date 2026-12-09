import { HomePage } from './pages/HomePage';
import { ServicesPage } from './pages/ServicesPage';
import { ServiceDetailPage } from './pages/ServiceDetailPage';
import { services } from './features/catalog/data';

// Native links retain browser history and work with Vite's SPA fallback.
// Production hosting must serve index.html for these frontend paths.
export function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return <HomePage />;
  if (path === '/dich-vu') return <ServicesPage />;
  const match = /^\/dich-vu\/([^/]+)$/.exec(path);
  return <ServiceDetailPage service={match ? services.find(service => service.id === match[1]) : undefined} />;
}
