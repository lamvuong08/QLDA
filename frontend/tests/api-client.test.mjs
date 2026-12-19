import test from 'node:test';
import assert from 'node:assert/strict';
import { createApiClient, ApiError } from '../src/services/apiClient.ts';
const ok = { success: true, data: { user_id: 1 }, message: 'Thành công' };
test('API client joins base/path once and sends JSON with cookie credentials', async () => {
  let seen;
  const request = createApiClient({ csrf: false, baseUrl: 'http://localhost:5000/api/', fetcher: async (...args) => { seen = args; return Response.json(ok, { status: 201 }); } });
  const result = await request('/auth/register', { method: 'POST', body: { email: 'test@example.test' } });
  assert.equal(seen[0], 'http://localhost:5000/api/auth/register');
  assert.equal(seen[1].method, 'POST'); assert.equal(seen[1].credentials, 'include');
  assert.equal(seen[1].headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(seen[1].body), { email: 'test@example.test' });
  assert.equal(result.status, 201); assert.deepEqual(result.body, ok);
});
test('API client preserves error code/status but never server diagnostics', async () => {
  const request = createApiClient({ csrf: false, baseUrl: '/api', fetcher: async () => Response.json({ success: false, code: 'DUPLICATE_EMAIL', message: 'secret SQL stack' }, { status: 409 }) });
  await assert.rejects(request('/auth/register'), error => error instanceof ApiError && error.status === 409 && error.code === 'DUPLICATE_EMAIL' && !error.message.includes('secret'));
});
test('network failures are sanitized and POST is never retried automatically', async () => {
  let calls = 0;
  const request = createApiClient({ csrf: false, baseUrl: '/api', fetcher: async () => { calls++; throw new Error('private connection details'); } });
  await assert.rejects(request('/auth/register', { method: 'POST' }), { code: 'NETWORK_ERROR', status: 0 });
  assert.equal(calls, 1);
});
test('timeout aborts request, releases timer, and allows another request', async () => {
  let calls = 0, aborted = false;
  const request = createApiClient({ csrf: false, baseUrl: '/api', timeoutMs: 10, fetcher: async (_url, { signal }) => {
    calls++; if (calls > 1) return Response.json(ok);
    return new Promise((_resolve, reject) => signal.addEventListener('abort', () => { aborted = true; reject(signal.reason); }, { once: true }));
  } });
  await assert.rejects(request('/auth/register'), { code: 'TIMEOUT' });
  assert.equal(aborted, true); assert.deepEqual((await request('/health')).body, ok);
});
test('malformed JSON and false success envelopes never count as success', async () => {
  for (const response of [new Response('<html>error</html>'), Response.json({ success: false, data: null, message: 'bad' }), Response.json({ success: true })]) {
    const request = createApiClient({ csrf: false, baseUrl: '/api', fetcher: async () => response });
    await assert.rejects(request('/auth/register'), { code: 'INVALID_RESPONSE' });
  }
});
test('non-JSON 500 still retains status; invalid API configuration does not fetch', async () => {
  const request = createApiClient({ csrf: false, baseUrl: '/api', fetcher: async () => new Response('<html>SQL secret</html>', { status: 500 }) });
  await assert.rejects(request('/auth/register'), { status: 500, code: 'HTTP_ERROR' });
  const invalid = createApiClient({ csrf: false, baseUrl: '', fetcher: async () => { throw Error('must not fetch'); } });
  await assert.rejects(invalid('/auth/register'), { code: 'API_CONFIGURATION' });
});
