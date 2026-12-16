import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/vietnamese-400.css';
import '@fontsource/inter/vietnamese-600.css';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css';
import { App } from './App';
import { AuthProvider } from './context/AuthContext';
import './styles/home.css';
import './styles/catalog.css';
import './styles/treatment-packages.css';
import './styles/account.css';
import './styles/booking.css';
import './styles/appointments.css';
import './styles/admin.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode><AuthProvider><App /></AuthProvider></StrictMode>,
);
