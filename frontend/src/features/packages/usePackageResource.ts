import { useEffect, useState } from 'react';

type Resource<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: unknown };
type Loader<T> = (signal: AbortSignal) => Promise<T>;

export function usePackageResource<T>(load: Loader<T> | null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ load: Loader<T>; attempt: number; state: Resource<T> }>();

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    const { signal } = controller;
    load(signal).then(data => {
      if (!signal.aborted) setResult({ load, attempt, state: { status: 'ready', data } });
    }).catch(error => {
      if (!signal.aborted) setResult({ load, attempt, state: { status: 'error', error } });
    });
    return () => controller.abort();
  }, [load, attempt]);

  const state: Resource<T> = result && result.load === load && result.attempt === attempt
    ? result.state : { status: 'loading' };
  return { state, retry: () => setAttempt(value => value + 1) };
}
