import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, createApiClient } from '../src/services/apiClient.ts';
import { chatErrorMessage, getChatReply } from '../src/features/chatbot/chatbotService.ts';

const response = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('chat API uses the shared cookie and CSRF client and maps catalog rows for the widget', async () => {
  const calls = [];
  const request = createApiClient({
    baseUrl: 'http://localhost:5000/api',
    fetcher: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith('/auth/csrf')) return response({ success: true, data: { csrf_token: 'csrf-value' }, message: 'ok' });
      return response({ success: true, message: 'Thành công', data: {
        kind: 'answer', answer: 'Dịch vụ và gói phù hợp.', faq_ids: [3], source: 'llm',
        services: [{ dichvu_id: 5, ten_dich_vu: 'Massage thư giãn', don_gia: '450000.00', thoi_luong: 60, ten_danh_muc: 'Massage' }],
        packages: [{ goi_id: 2, ten_goi: 'Gói An Nhiên', don_gia: '1250000.00', so_buoi: 5, thoi_han_ngay: 90, dichvu_id: 5 }],
      } });
    },
  });
  const reply = await getChatReply('Gói này bao nhiêu?', [{ role: 'user', text: 'Xin chào' }, { role: 'model', text: 'Chào bạn!' }], new AbortController().signal, request);
  assert.equal(reply.kind, 'answer');
  assert.equal(reply.text, 'Dịch vụ và gói phù hợp.');
  assert.deepEqual(reply.services?.[0], { id: '5', title: 'Massage thư giãn', categoryLabel: 'Massage', duration: 60, price: '450.000 ₫' });
  assert.deepEqual(reply.packages?.[0], { id: '2', title: 'Gói An Nhiên', price: '1.250.000 ₫', sessions: 5, validityDays: 90 });
  assert.equal(calls[0].url, 'http://localhost:5000/api/auth/csrf');
  assert.equal(calls[1].url, 'http://localhost:5000/api/chat');
  assert.equal(calls[1].options.method, 'POST');
  assert.equal(calls[1].options.credentials, 'include');
  assert.equal(calls[1].options.headers['X-CSRF-Token'], 'csrf-value');
  assert.deepEqual(JSON.parse(calls[1].options.body), {
    message: 'Gói này bao nhiêu?', history: [{ role: 'user', text: 'Xin chào' }, { role: 'model', text: 'Chào bạn!' }],
  });
});

test('chat API omits empty history and preserves backend reply kinds', async () => {
  let payload;
  const request = createApiClient({
    baseUrl: 'http://localhost:5000/api',
    fetcher: async (url, options) => {
      if (url.endsWith('/auth/csrf')) return response({ success: true, data: { csrf_token: 'csrf-value' }, message: 'ok' });
      payload = JSON.parse(options.body);
      return response({ success: true, message: 'Thành công', data: { kind: 'handoff', answer: 'Vui lòng liên hệ Spa.', services: [], packages: [] } });
    },
  });
  const reply = await getChatReply('Cho hỏi thêm?', [], new AbortController().signal, request);
  assert.deepEqual(payload, { message: 'Cho hỏi thêm?' });
  assert.equal(reply.kind, 'handoff');
  assert.equal(reply.text, 'Vui lòng liên hệ Spa.');
});

test('optional null or missing catalog arrays render as empty results for every reply kind', async () => {
  let data = { kind: 'medical', answer: 'Mình không thể tư vấn y khoa.', services: null, packages: null };
  const request = createApiClient({
    baseUrl: 'http://localhost:5000/api',
    fetcher: async url => {
      if (url.endsWith('/auth/csrf')) return response({ success: true, data: { csrf_token: 'csrf-value' }, message: 'ok' });
      return response({ success: true, message: 'Thành công', data });
    },
  });
  const reply = await getChatReply('Câu hỏi y khoa', [], new AbortController().signal, request);
  assert.equal(reply.kind, 'medical');
  assert.deepEqual(reply.services, []);
  assert.deepEqual(reply.packages, []);
  data = { kind: 'outside', answer: 'Chỉ hỗ trợ thông tin Spa.' };
  const missingCatalog = await getChatReply('Thời tiết?', [], new AbortController().signal, request);
  assert.deepEqual(missingCatalog.services, []);
  assert.deepEqual(missingCatalog.packages, []);
});

test('chat history is capped at eight items and 1000 characters and known API failures get safe retry copy', async () => {
  let payload;
  const request = createApiClient({
    baseUrl: 'http://localhost:5000/api',
    fetcher: async (url, options) => {
      if (url.endsWith('/auth/csrf')) return response({ success: true, data: { csrf_token: 'csrf-value' }, message: 'ok' });
      payload = JSON.parse(options.body);
      return response({ success: true, message: 'Thành công', data: { kind: 'outside', answer: 'Chỉ hỗ trợ thông tin Spa.' } });
    },
  });
  const history = Array.from({ length: 10 }, (_, index) => ({ role: index % 2 ? 'model' : 'user', text: index === 9 ? 'x'.repeat(1200) : `turn-${index}` }));
  await getChatReply('Thời tiết?', history, new AbortController().signal, request);
  assert.deepEqual(payload.history, history.slice(-8).map(turn => ({ ...turn, text: turn.text.slice(0, 1000) })));
  assert.equal(payload.history.at(-1).text.length, 1000);
  assert.match(chatErrorMessage(new ApiError(429, 'RATE_LIMITED')), /chờ một chút/);
  assert.match(chatErrorMessage(new ApiError(503, 'CHATBOT_UNAVAILABLE')), /chưa thể phản hồi/);
  assert.match(chatErrorMessage(new ApiError(0, 'TIMEOUT')), /quá lâu/);
  assert.match(chatErrorMessage(new ApiError(0, 'NETWORK_ERROR')), /chưa thể phản hồi/);
  assert.match(chatErrorMessage(new ApiError(200, 'INVALID_RESPONSE')), /chưa thể phản hồi/);
});
