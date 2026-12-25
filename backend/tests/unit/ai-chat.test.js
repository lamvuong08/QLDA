// QLDA-33 unit tests: Gemini client (fake fetch), RAG retrieval, spending guard, config and the chat service (fake LLM).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiClient, LlmError, toGeminiSchema } from '../../src/services/llm/gemini.client.js';
import { retrieve, terms } from '../../src/modules/ai-chat/retrieval.js';
import { createSpendingGuard } from '../../src/modules/ai-chat/budget.js';
import { loadChatConfig } from '../../src/modules/ai-chat/ai-chat.config.js';
import { createChatService } from '../../src/modules/ai-chat/ai-chat.service.js';
import { REPLY_SCHEMA } from '../../src/modules/ai-chat/prompt.js';
import { TEMPLATES } from '../../src/modules/ai-chat/templates.js';

const KEY = 'test-key-never-logged';
const knowledge = {
  faqs: [
    { faq_id: 1, cau_hoi: 'Làm thế nào để hủy lịch?', cau_tra_loi: 'Mở Lịch của tôi, còn ít nhất 2 giờ.', chu_de: 'Chính sách', tu_khoa: 'hủy lịch, hủy hẹn' },
    { faq_id: 2, cau_hoi: 'Tôi có thể thanh toán bằng hình thức nào?', cau_tra_loi: 'Tại quầy.', chu_de: 'Thanh toán', tu_khoa: 'thanh toán, chuyển khoản' },
    { faq_id: 3, cau_hoi: 'Thời hạn sử dụng gói tính từ khi nào?', cau_tra_loi: 'Từ lúc thanh toán.', chu_de: 'Gói liệu trình', tu_khoa: 'thời hạn, hết hạn' },
  ],
  services: [
    { dichvu_id: 5, ten_dich_vu: 'Massage thư giãn', ten_danh_muc: 'Massage', don_gia: '450000.00', thoi_luong: 60, mo_ta_ngan: 'Toàn thân' },
    { dichvu_id: 6, ten_dich_vu: 'Gội đầu dưỡng sinh', ten_danh_muc: 'Gội đầu', don_gia: '280000.00', thoi_luong: 45, mo_ta_ngan: null },
  ],
  packages: [{ goi_id: 2, ten_goi: 'Gói An Nhiên', mo_ta: null, so_buoi: 5, don_gia: '1250000.00', thoi_han_ngay: 90, dichvu_id: 5, ten_dich_vu: 'Massage thư giãn' }],
};
const ok = body => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const geminiBody = (text, usage = { promptTokenCount: 900, candidatesTokenCount: 60 }) => ({ candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }], usageMetadata: usage });

test('Gemini client: request shape, key only in header, JSON mode with upper-case schema', async () => {
  let seen;
  const client = createGeminiClient({ apiKey: KEY, model: 'gemini-2.5-flash', fetcher: async (url, init) => { seen = { url, init, body: JSON.parse(init.body) }; return ok(geminiBody('{"a":1}')); } });
  const out = await client.generate({ system: 'SYS', messages: [{ role: 'user', text: 'Hỏi' }], schema: REPLY_SCHEMA, maxOutputTokens: 300 });
  assert.deepEqual(out, { text: '{"a":1}', usage: { input: 900, output: 60 } });
  assert.equal(seen.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
  assert.equal(seen.init.headers['x-goog-api-key'], KEY); assert.equal(seen.url.includes(KEY), false);
  assert.deepEqual(seen.body.systemInstruction, { parts: [{ text: 'SYS' }] });
  assert.deepEqual(seen.body.contents, [{ role: 'user', parts: [{ text: 'Hỏi' }] }]);
  assert.equal(seen.body.generationConfig.responseMimeType, 'application/json');
  assert.equal(seen.body.generationConfig.maxOutputTokens, 300);
  assert.equal(seen.body.generationConfig.responseSchema.type, 'OBJECT');
  assert.equal(seen.body.generationConfig.responseSchema.properties.faq_ids.items.type, 'INTEGER');
  assert.deepEqual(toGeminiSchema({ type: 'string', enum: ['a'] }), { type: 'STRING', enum: ['a'] });
});

test('Gemini client errors are coded, never carry the key, and time out', async () => {
  const cases = [
    [async () => new Response('{"error":{"message":"API key ' + KEY + ' invalid"}}', { status: 400 }), 'LLM_HTTP_ERROR'],
    [async () => new Response('{}', { status: 429 }), 'LLM_RATE_LIMITED'],
    [async () => ok({ promptFeedback: { blockReason: 'SAFETY' } }), 'LLM_BLOCKED'],
    [async () => ok(geminiBody('')), 'LLM_EMPTY'],
    [async () => { throw new Error('ECONNRESET ' + KEY); }, 'LLM_NETWORK'],
    [(_url, init) => new Promise((_r, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')))), 'LLM_TIMEOUT'],
  ];
  for (const [fetcher, code] of cases) {
    const client = createGeminiClient({ apiKey: KEY, model: 'm', timeoutMs: 20, fetcher });
    const error = await client.generate({ system: 's', messages: [{ role: 'user', text: 'q' }] }).catch(e => e);
    assert.ok(error instanceof LlmError, code); assert.equal(error.code, code);
    assert.equal(JSON.stringify({ ...error, message: error.message }).includes(KEY), false);
  }
  assert.throws(() => createGeminiClient({ apiKey: '', model: 'm' }));
});

test('RAG retrieval matches FAQ by question/keywords and the catalog by name, accent-insensitive', () => {
  assert.deepEqual(terms('Làm thế nào để HỦY lịch?'), ['huy', 'lich']);
  let r = retrieve('huy lich the nao', knowledge);
  assert.deepEqual(r.faqs.map(f => f.faq_id), [1]); assert.deepEqual(r.services, []);
  r = retrieve('Massage thư giãn giá bao nhiêu?', knowledge);
  assert.deepEqual(r.services.map(s => s.dichvu_id), [5]); assert.deepEqual(r.packages.map(p => p.goi_id), [2]);
  r = retrieve('Gội đầu dưỡng sinh mất bao lâu?', knowledge);
  assert.deepEqual(r.services.map(s => s.dichvu_id), [6]); assert.deepEqual(r.packages, []);
  r = retrieve('Spa có những dịch vụ gì?', knowledge);
  assert.deepEqual(r.services.map(s => s.dichvu_id), [5, 6]);
  r = retrieve('Gói liệu trình hết hạn khi nào?', knowledge);
  assert.deepEqual(r.faqs.map(f => f.faq_id), [3]); assert.deepEqual(r.packages.map(p => p.goi_id), [2]);
  assert.deepEqual(retrieve('Thời tiết mai thế nào?', knowledge), { faqs: [], services: [], packages: [] });
});

test('spending guard refuses a call that could pass the monthly limit and resets each month', () => {
  let now = Date.parse('2026-12-31T16:00:00Z'); // 23:00 on 31/12 in Vietnam
  const guard = createSpendingGuard({ limitVnd: 20, inputPricePer1M: 8000, outputPricePer1M: 65000, clock: () => now });
  assert.equal(guard.cost(1_000_000, 0), 8000);
  assert.equal(guard.allows(1000, 100), true); // worst case 8 + 6.5 = 14.5 đ ≤ 20 đ
  guard.record({ input: 1000, output: 0 });       // spent 8 đ; next worst case 8 + 14.5 = 22.5 đ > 20 đ
  assert.equal(guard.allows(1000, 100), false);
  assert.equal(guard.snapshot().month, '2026-12');
  now = Date.parse('2026-12-31T17:30:00Z'); // 00:30 on 1/1 in Vietnam
  assert.deepEqual(guard.snapshot(), { month: '2027-01', spentVnd: 0, limitVnd: 20 });
  assert.equal(createSpendingGuard({ limitVnd: 0, inputPricePer1M: 1, outputPricePer1M: 1 }).allows(1e9, 1e9), true);
});

test('config: off by default and without a key; invalid values are rejected', () => {
  assert.equal(loadChatConfig({}).enabled, false);
  assert.equal(loadChatConfig({ CHATBOT_ENABLED: 'true' }).enabled, false);
  const on = loadChatConfig({ CHATBOT_ENABLED: 'true', LLM_API_KEY: 'k', LLM_MODEL: '', LLM_SPENDING_LIMIT_VND: '' });
  assert.deepEqual([on.enabled, on.model, on.spendingLimitVnd, on.timeoutMs], [true, 'gemini-3.5-flash-lite', 0, 8000]);
  for (const env of [{ CHATBOT_ENABLED: 'yes' }, { LLM_MODEL: 'models/../x' }, { LLM_TIMEOUT_MS: '10' }]) assert.throws(() => loadChatConfig(env), /chatbot/);
});

function service({ reply = '{"kind":"answer","answer":"Massage thư giãn giá 450.000 đ cho 60 phút.","faq_ids":[],"service_ids":[5,99],"package_ids":[2]}', enabled = true, limit = 0, fail } = {}) {
  const calls = [], logs = [];
  const llm = { model: 'fake-gemini', async generate(request) { calls.push(request); if (fail) throw fail; return { text: reply, usage: { input: 800, output: 40 } }; } };
  const budget = createSpendingGuard({ limitVnd: limit, inputPricePer1M: 8000, outputPricePer1M: 65000 });
  const chat = createChatService({ repository: { knowledge: async () => knowledge }, llm, budget, enabled, logger: { error: m => logs.push(m) } });
  return { chat, calls, logs, budget };
}

test('chat service: grounded answer with ids limited to the context and catalog rows for the FE', async () => {
  const s = service();
  const out = await s.chat.ask({ message: '  Massage thư giãn giá bao nhiêu? ', history: [{ role: 'user', text: 'xin chào' }] });
  assert.equal(out.kind, 'answer'); assert.deepEqual(out.service_ids, [5]); assert.deepEqual(out.package_ids, [2]);
  assert.deepEqual(out.services, [{ dichvu_id: 5, ten_dich_vu: 'Massage thư giãn', don_gia: '450000.00', thoi_luong: 60, ten_danh_muc: 'Massage' }]);
  assert.equal(out.packages[0].goi_id, 2); assert.equal(out.source, 'llm'); assert.ok(out.prompt_version);
  const prompt = s.calls[0];
  assert.ok(prompt.messages.at(-1).text.includes('[DV#5] Massage thư giãn | 60 phút | 450.000 đ'));
  assert.equal(prompt.messages[0].text, 'xin chào'); assert.equal(prompt.schema, REPLY_SCHEMA);
  assert.ok(s.budget.snapshot().spentVnd > 0);
});

test('chat service: medical questions never reach the model; disabled, budget and model errors are 503', async () => {
  const s = service();
  const medical = await s.chat.ask({ message: 'Tôi đang mang thai có massage được không?' });
  assert.deepEqual([medical.kind, medical.answer, medical.source, s.calls.length], ['medical', TEMPLATES.medical, 'guard', 0]);
  await assert.rejects(s.chat.ask({ message: '   ' }), { status: 400 });
  await assert.rejects(service({ enabled: false }).chat.ask({ message: 'giá massage' }), { status: 503, code: 'CHATBOT_DISABLED' });
  const tight = service({ limit: 1 });
  await assert.rejects(tight.chat.ask({ message: 'giá massage' }), { status: 503, code: 'CHATBOT_BUDGET_EXCEEDED' });
  assert.equal(tight.calls.length, 0);
  const broken = service({ fail: Object.assign(new LlmError('LLM_TIMEOUT'), { usage: { input: 100, output: 0 } }) });
  await assert.rejects(broken.chat.ask({ message: 'giá massage' }), { status: 503, code: 'CHATBOT_UNAVAILABLE' });
  assert.ok(broken.logs.every(l => !l.includes('giá massage')) && broken.logs.some(l => l.includes('LLM_TIMEOUT')));
});

test('chat service: an unusable model reply becomes the staff hand-off message', async () => {
  const s = service({ reply: 'Xin lỗi tôi không biết' });
  const out = await s.chat.ask({ message: 'Spa mở cửa Tết không?' });
  assert.deepEqual([out.kind, out.answer, out.services, out.packages], ['handoff', TEMPLATES.handoff, [], []]);
  assert.ok(s.logs.some(l => l.includes('sai định dạng')));
});
