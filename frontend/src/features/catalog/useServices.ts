import { useEffect, useState } from 'react';
import { listBookableServices } from '../booking/booking.api';
import type { BookingService } from '../booking/booking.api';

type ServicesState = { status: 'loading' | 'ready' | 'error'; items: BookingService[] };

export function useServices() {
  const [state, setState] = useState<ServicesState>({ status: 'loading', items: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading', items: [] });
    listBookableServices().then(items => {
      if (active) setState({ status: 'ready', items });
    }).catch(() => {
      if (active) setState({ status: 'error', items: [] });
    });
    return () => { active = false; };
  }, [attempt]);

  return { ...state, retry: () => setAttempt(value => value + 1) };
}
