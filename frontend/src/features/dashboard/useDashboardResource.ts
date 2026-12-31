import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';

export type DashboardResourceState<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; message: string };

/**
 * Loads one independent dashboard block with its own loading, error, and retry lifecycle.
 * - Cancels in-flight work on unmount or reload via `AbortController`.
 * - Forwards 401 -> `unauthorized()` and non-CSRF 403 -> `restore({ background: true })`.
 * - Never substitutes fallback `0` values on failure.
 */
export function useDashboardResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  formatError: (error: unknown) => string,
  refreshToken: number,
) {
  const { unauthorized, restore } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<DashboardResourceState<T>>({ status: 'loading' });
  const loadRef = useRef(load);
  const formatErrorRef = useRef(formatError);
  loadRef.current = load;
  formatErrorRef.current = formatError;

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });

    loadRef
      .current(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setState({ status: 'ready', data });
        }
      })
      .catch(cause => {
        if (controller.signal.aborted) return;
        if (cause instanceof ApiError && cause.status === 401) {
          unauthorized();
        } else if (cause instanceof ApiError && cause.status === 403 && !cause.code.startsWith('CSRF_')) {
          void restore({ background: true });
        }
        setState({ status: 'error', message: formatErrorRef.current(cause) });
      });

    return () => controller.abort();
  }, [attempt, refreshToken, restore, unauthorized]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);

  return { state, retry };
}
