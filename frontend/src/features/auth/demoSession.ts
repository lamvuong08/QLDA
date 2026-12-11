import type { ProfileValues } from './validation';

export const demoSessionKey = 'an-moc:demo-profile:v1';
export type DemoStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function readDemoProfile(storage: DemoStorage): ProfileValues | null {
  try {
    const raw = storage.getItem(demoSessionKey);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null || !('mode' in data) || data.mode !== 'demo' || !('profile' in data)) return null;
    const profile = data.profile;
    if (typeof profile !== 'object' || profile === null || !('fullName' in profile) || !('email' in profile) || !('phone' in profile)) return null;
    if (typeof profile.fullName !== 'string' || typeof profile.email !== 'string' || typeof profile.phone !== 'string') return null;
    return { fullName: profile.fullName, email: profile.email, phone: profile.phone };
  } catch {
    return null;
  }
}

export function writeDemoProfile(storage: DemoStorage, profile: ProfileValues) {
  // Explicit allowlist: credentials, tokens and role claims are never persisted.
  storage.setItem(demoSessionKey, JSON.stringify({ mode: 'demo', profile: { fullName: profile.fullName, email: profile.email, phone: profile.phone } }));
}
