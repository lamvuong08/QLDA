import { ApiError } from '../../services/apiClient.ts';
import { getCurrentUser, loginAccount, logoutAccount } from './auth.api.ts';
import type { AccountUser } from './auth.api.ts';
import type { LoginValues } from './validation.ts';

export type AuthSnapshot = { status: 'loading' | 'authenticated' | 'anonymous' | 'error'; user: AccountUser | null; error: string };
export function createAuthStore(api = { me: getCurrentUser, login: loginAccount, logout: logoutAccount }) {
  let state: AuthSnapshot = { status: 'loading', user: null, error: '' };
  const listeners = new Set<() => void>();
  let generation = 0, restoring: Promise<void> | null = null, activeAction = false;
  const publish = (next: AuthSnapshot) => { state = next; listeners.forEach(listener => listener()); };
  const anonymous = () => publish({ status: 'anonymous', user: null, error: '' });
  const invalidate = () => { restoring = null; return ++generation; };
  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    restore({ background = false }: { background?: boolean } = {}): Promise<void> {
      if (activeAction) return Promise.resolve();
      if (restoring) return restoring;
      const current = ++generation;
      if (!background || (state.status !== 'authenticated' && state.status !== 'anonymous')) {
        publish({ status: 'loading', user: null, error: '' });
      }
      restoring = api.me().then(user => {
        if (generation === current) publish({ status: 'authenticated', user, error: '' });
      }).catch(error => {
        if (generation !== current) return;
        if (error instanceof ApiError && error.status === 401) anonymous();
        else publish({ status: 'error', user: null, error: 'Chưa kiểm tra được phiên đăng nhập. Vui lòng thử lại.' });
      }).finally(() => { if (generation === current) restoring = null; });
      return restoring;
    },
    async login(values: LoginValues) {
      const current = invalidate();
      activeAction = true;
      try {
        await api.login(values);
        const user = await api.me();
        if (generation === current) publish({ status: 'authenticated', user, error: '' });
        return user;
      } catch (error) { if (generation === current) anonymous(); throw error; }
      finally { activeAction = false; }
    },
    async logout() {
      const current = invalidate();
      activeAction = true;
      try { await api.logout(); if (generation === current) anonymous(); }
      finally { activeAction = false; }
    },
    unauthorized() { invalidate(); anonymous(); },
  };
}
