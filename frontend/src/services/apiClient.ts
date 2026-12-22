export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export type ApiEnvelope<T> = { success: true; data: T; message: string };
export type ApiResult<T> = { status: number; body: ApiEnvelope<T> };
// headers: extra request headers (e.g. Idempotency-Key). Built-in auth/CSRF/JSON headers always take precedence.
export type ApiRequestOptions = { method?: string; body?: unknown; headers?: Record<string, string>; signal?: AbortSignal };
export type ApiRequest = <T>(path: string, options?: ApiRequestOptions) => Promise<ApiResult<T>>;

export function createApiClient({ baseUrl, fetcher = globalThis.fetch, timeoutMs = 12000, csrf = true }: {
  baseUrl: string; fetcher?: typeof fetch; timeoutMs?: number; csrf?: boolean;
}): ApiRequest {
  let csrfPending: Promise<string> | null = null;
  const raw = async <T>(path: string, options: ApiRequestOptions = {}, csrfToken?: string): Promise<ApiResult<T>> => {
    if (!baseUrl.trim() || !path.startsWith('/') || path.startsWith('//')) throw new ApiError(0, 'API_CONFIGURATION');
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    try {
      const signal = options.signal ? AbortSignal.any([controller.signal, options.signal]) : controller.signal;
      signal.throwIfAborted();
      const response = await fetcher(baseUrl.replace(/\/+$/, '') + path, {
        method: options.method ?? 'GET', signal, credentials: 'include',
        headers: { ...options.headers, Accept: 'application/json', 'X-Auth-Mode': 'cookie', ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}), ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      });
      const json: unknown = await response.json().catch(() => null);
      const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : null;
      if (!response.ok) throw new ApiError(response.status, typeof record?.code === 'string' ? record.code : 'HTTP_ERROR');
      if (record?.success !== true || !('data' in record) || typeof record.message !== 'string') throw new ApiError(response.status, 'INVALID_RESPONSE');
      return { status: response.status, body: record as ApiEnvelope<T> };
    } catch (error) {
      options.signal?.throwIfAborted();
      if (timedOut) throw new ApiError(0, 'TIMEOUT');
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, 'NETWORK_ERROR');
    } finally { clearTimeout(timer); }
  };
  async function csrfToken() {
    // Coalesce concurrent bootstraps; never store credentials or CSRF tokens in Web Storage.
    if (!csrfPending) {
      csrfPending = raw<{ csrf_token: string }>('/auth/csrf').then(result => {
        const token = result.body.data?.csrf_token;
        if (typeof token !== 'string' || !token) throw new ApiError(200, 'INVALID_RESPONSE');
        return token;
      }).finally(() => { csrfPending = null; });
    }
    return csrfPending;
  }
  return async <T>(path: string, options: ApiRequestOptions = {}): Promise<ApiResult<T>> => {
    const method = (options.method ?? 'GET').toUpperCase();
    const token = csrf && !['GET', 'HEAD', 'OPTIONS'].includes(method) ? await csrfToken() : undefined;
    return raw<T>(path, options, token); // No automatic replay of a state-changing request.
  };
}

// Base URL includes /api; feature services supply paths such as /auth/register.
export const apiBaseUrl = import.meta.env?.VITE_API_BASE_URL ?? 'http://localhost:5000/api';
export const apiRequest = createApiClient({ baseUrl: apiBaseUrl });
