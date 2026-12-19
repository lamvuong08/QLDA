import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { createAuthStore } from '../features/auth/auth.session';

type AuthStore = ReturnType<typeof createAuthStore>;
const AuthContext = createContext<AuthStore | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createAuthStore());
  useEffect(() => {
    // Old demo data is discarded, never interpreted as an authenticated identity.
    try { window.sessionStorage.removeItem('an-moc:demo-profile:v1'); } catch { /* Authentication does not require Web Storage. */ }
    void store.restore();
    const refresh = () => {
      if (document.visibilityState !== 'hidden') void store.restore({ background: true });
    };
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [store]);
  return <AuthContext.Provider value={store}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const store = useContext(AuthContext);
  if (!store) throw new Error('AuthProvider is required.');
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return { ...state, login: store.login, logout: store.logout, restore: store.restore, unauthorized: store.unauthorized };
}
