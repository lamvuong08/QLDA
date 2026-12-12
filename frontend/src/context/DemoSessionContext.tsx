import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { demoSessionKey, readDemoProfile, writeDemoProfile } from '../features/auth/demoSession';
import type { ProfileValues } from '../features/auth/validation';

type DemoSession = {
  profile: ProfileValues | null;
  startDemo: (email: string) => boolean;
  saveProfile: (values: ProfileValues) => boolean;
  endDemo: () => boolean;
};

const DemoSessionContext = createContext<DemoSession | null>(null);

function initialProfile() {
  if (!import.meta.env.DEV) return null;
  try { return readDemoProfile(window.sessionStorage); } catch { return null; }
}

export function DemoSessionProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<ProfileValues | null>(initialProfile);

  function saveProfile(values: ProfileValues) {
    if (!import.meta.env.DEV) return false;
    try {
      writeDemoProfile(window.sessionStorage, values);
      setProfile({ ...values });
      return true;
    } catch {
      return false;
    }
  }

  function startDemo(email: string) {
    return saveProfile({ fullName: 'Nguyễn An', email: email.trim().toLowerCase(), phone: '0900000000' });
  }

  function endDemo() {
    try {
      window.sessionStorage.removeItem(demoSessionKey);
      setProfile(null);
      return true;
    } catch {
      return false;
    }
  }

  return <DemoSessionContext.Provider value={{ profile, startDemo, saveProfile, endDemo }}>{children}</DemoSessionContext.Provider>;
}

export function useDemoSession() {
  const context = useContext(DemoSessionContext);
  if (!context) throw new Error('DemoSessionProvider is required.');
  return context;
}
