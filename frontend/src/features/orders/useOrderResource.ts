import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';

type LoadState<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: unknown };
type Load<T> = (isActive: () => boolean, signal: AbortSignal) => Promise<T>;

export function useOrderResource<T>(load: Load<T> | null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ load: Load<T>; attempt: number; state: LoadState<T> }>();
  const { unauthorized } = useAuth();

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    const { signal } = controller;
    load(() => !signal.aborted, signal).then(data => {
      if (!signal.aborted) setResult({ load, attempt, state: { status: 'ready', data } });
    }).catch(error => {
      if (signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) unauthorized();
      setResult({ load, attempt, state: { status: 'error', error } });
    });
    return () => controller.abort();
  }, [load, attempt, unauthorized]);

  useEffect(() => {
    function refresh(event: PageTransitionEvent) {
      if (event.persisted) setAttempt(previous => previous + 1);
    }
    window.addEventListener('pageshow', refresh);
    return () => window.removeEventListener('pageshow', refresh);
  }, []);

  const state: LoadState<T> = result && result.load === load && result.attempt === attempt
    ? result.state : { status: 'loading' };
  return { state, retry: () => setAttempt(previous => previous + 1) };
}
