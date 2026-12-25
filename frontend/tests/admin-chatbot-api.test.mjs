import test from 'node:test';
import assert from 'node:assert/strict';
import { createApiClient } from '../src/services/apiClient.ts';
import { createAdminChatbotApi } from '../src/features/admin-chatbot/adminChatbotService.ts';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const envelope = data => ({ success: true, message: 'Thành công', data });

test('admin chatbot adapter loads real settings, usage, FAQ and logs through the shared cookie/CSRF client', async () => {
  const calls = [];
  const request = createApiClient({
    baseUrl: 'http://localhost:5000/api',
    fetcher: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith('/auth/csrf')) return json(envelope({ csrf_token: 'csrf-value' }));
      if (url.includes('/admin/faqs?')) return json(envelope([{ id: 12, question: 'Hủy lịch thế nào?', answer: 'Mở Lịch của tôi.', category: 'booking', visible: true, updatedAt: '2026-12-25T10:00:00.000Z' }]));
      if (url.includes('/admin/chatbot/logs?')) return json(envelope([{ code: 'CHAT-21', time: '2026-12-25T10:00:00.000Z', question: 'Hủy lịch?', reply: 'Mở Lịch của tôi.', status: 'success', durationMs: 900, errorMessage: null }]));
      if (url.endsWith('/admin/chatbot/settings')) return json(envelope({ enabled: true, effectiveEnabled: false, limitVnd: 50000, effectiveLimitVnd: 40000, revision: 4 }));
      if (url.endsWith('/admin/chatbot/usage')) return json(envelope({ month: '2026-12', spentVnd: 1200, reservedVnd: 100, requests: 3, estimated: 1 }));
      throw new Error(`Unexpected URL: ${url}`);
    },
  });
  const data = await createAdminChatbotApi(request).load();
  assert.equal(data.faqs[0].id, 12);
  assert.equal(data.logs[0].code, 'CHAT-21');
  assert.equal(data.enabled, true);
  assert.equal(data.effectiveEnabled, false);
  assert.equal(data.usage.spentVnd, 1200);
  assert.ok(calls.every(call => call.options.credentials === 'include'));
  assert.ok(calls.some(call => call.url.endsWith('/admin/faqs?page=1&limit=100')));
  assert.ok(calls.some(call => call.url.endsWith('/admin/chatbot/logs?page=1&limit=100')));
});

test('admin mutations use only the supported FAQ, visibility and settings contracts', async () => {
  const calls = [];
  const request = createApiClient({
    baseUrl: 'http://localhost:5000/api',
    fetcher: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith('/auth/csrf')) return json(envelope({ csrf_token: 'csrf-value' }));
      if (url.endsWith('/admin/faqs')) return json(envelope({ id: 2, question: 'Giờ mở cửa?', answer: 'Liên hệ Spa.', category: 'general', visible: true, updatedAt: '2026-12-25T10:00:00.000Z' }), 201);
      if (url.endsWith('/admin/faqs/2')) return json(envelope({ id: 2, question: 'Giờ mở cửa?', answer: 'Liên hệ Spa.', category: 'general', visible: false, updatedAt: '2026-12-25T11:00:00.000Z' }));
      if (url.endsWith('/admin/chatbot/settings')) return json(envelope({ enabled: false, effectiveEnabled: false, limitVnd: 50000, effectiveLimitVnd: 40000, revision: 5 }));
      throw new Error(`Unexpected URL: ${url}`);
    },
  });
  const api = createAdminChatbotApi(request);
  const draft = { category: 'general', question: 'Giờ mở cửa?', answer: 'Liên hệ Spa.', visible: true };
  assert.equal((await api.saveFaq(draft)).id, 2);
  assert.equal((await api.setFaqVisibility(2, false)).visible, false);
  assert.equal((await api.setEnabled(false)).enabled, false);
  assert.deepEqual(calls.filter(call => call.url.includes('/admin/')).map(({ url, options }) => ({
    url: url.replace('http://localhost:5000/api', ''), method: options.method,
    body: options.body ? JSON.parse(options.body) : undefined,
  })), [
    { url: '/admin/faqs', method: 'POST', body: draft },
    { url: '/admin/faqs/2', method: 'PATCH', body: { visible: false } },
    { url: '/admin/chatbot/settings', method: 'PATCH', body: { enabled: false } },
  ]);
  assert.ok(calls.filter(call => call.url.includes('/admin/')).every(call => call.options.headers['X-CSRF-Token'] === 'csrf-value'));
});

test('admin adapter follows backend pagination and rejects malformed rows instead of fabricating data', async () => {
  const faqPages = [];
  const request = async path => {
    if (path === '/admin/faqs?page=1&limit=100') {
      const rows = Array.from({ length: 100 }, (_, index) => ({ id: index + 1, question: `Q${index + 1}`, answer: 'A', category: 'general', visible: true, updatedAt: '2026-12-25T10:00:00.000Z' }));
      faqPages.push(1);
      return { status: 200, body: envelope(rows) };
    }
    if (path === '/admin/faqs?page=2&limit=100') {
      faqPages.push(2);
      return { status: 200, body: envelope([{ id: 101, question: 'Q101', answer: 'A', category: 'general', visible: true, updatedAt: '2026-12-25T10:00:00.000Z' }]) };
    }
    if (path.startsWith('/admin/chatbot/logs?')) return { status: 200, body: envelope([]) };
    if (path === '/admin/chatbot/settings') return { status: 200, body: envelope({ enabled: false, effectiveEnabled: false, limitVnd: 0, effectiveLimitVnd: 0, revision: 1 }) };
    if (path === '/admin/chatbot/usage') return { status: 200, body: envelope({ month: '2026-12', spentVnd: 0, reservedVnd: 0, requests: 0, estimated: 0 }) };
    throw new Error(path);
  };
  const data = await createAdminChatbotApi(request).load();
  assert.equal(data.faqs.length, 101);
  assert.deepEqual(faqPages, [1, 2]);
  await assert.rejects(createAdminChatbotApi(async () => ({ status: 200, body: envelope([{ id: 'bad' }]) })).load(), { code: 'INVALID_RESPONSE' });
});
