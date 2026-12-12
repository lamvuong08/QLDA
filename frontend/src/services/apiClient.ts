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
export type ApiRequest = <T>(path: string, options?: { method?: string; body?: unknown }) => Promise<ApiResult<T>>;

export function createApiClient({ baseUrl, fetcher = globalThis.fetch, timeoutMs = 12000 }: {
  baseUrl: string; fetcher?: typeof fetch; timeoutMs?: number;
}): ApiRequest {
  return async <T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> => {
    if (!baseUrl.trim() || !path.startsWith('/') || path.startsWith('//')) throw new ApiError(0, 'API_CONFIGURATION');
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    try {
      const response = await fetcher(baseUrl.replace(/\/+$/, '') + path, {
        method: options.method ?? 'GET', signal: controller.signal, credentials: 'omit',
        headers: { Accept: 'application/json', ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      });
      const json: unknown = await response.json().catch(() => null);
      const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : null;
      if (!response.ok) throw new ApiError(response.status, typeof record?.code === 'string' ? record.code : 'HTTP_ERROR');
      if (record?.success !== true || !('data' in record) || typeof record.message !== 'string') throw new ApiError(response.status, 'INVALID_RESPONSE');
      return { status: response.status, body: record as ApiEnvelope<T> };
    } catch (error) {
      if (timedOut) throw new ApiError(0, 'TIMEOUT');
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, 'NETWORK_ERROR');
    } finally { clearTimeout(timer); }
  };
}

// Base URL includes /api; feature services supply paths such as /auth/register.
export const apiRequest = createApiClient({ baseUrl: import.meta.env?.VITE_API_BASE_URL ?? 'http://localhost:5000/api' });
