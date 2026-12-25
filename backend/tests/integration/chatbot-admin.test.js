import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test, before, after } from 'node:test';
import request from 'supertest';
import { loadTestConfig, assertTestDatabase } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createPool } from '../../src/config/database.js';
import { createApp } from '../../src/app.js';
import { createTokens } from '../../src/utils/jwt.js';
import { createControls } from '../../src/modules/faq/controls.js';
import { manageChat, createChatRuntime } from '../../src/modules/faq/runtime.js';

const database = 'web_spa_test_qlda26_' + randomBytes(5).toString('hex');
const prices = { enabled: true, inputPricePer1M: 1000000, outputPricePer1M: 1000000 };
const faq = { category: 'booking', question: 'Làm sao để đặt lịch?', answer: 'Chọn dịch vụ.', visible: true };
let pool, config, api, headers, controls;
const call = (method, path, body) => api[method]('/api/admin/' + path).set(headers).send(body);

before(async () => {
  const base = loadTestConfig();
  config = { ...base, db: { ...base.db, database } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  controls = createControls(pool, database, prices);
  const [admin] = await pool.execute("INSERT INTO user(email,password_hash,ho_ten,role,trang_thai) VALUES ('admin@example.test','unused','Admin','ADMIN',1)");
  headers = { Authorization: 'Bearer ' + createTokens(config).sign({ user_id: admin.insertId, role: 'ADMIN' }) };
  api = request(createApp({ config, pool, chatbotControls: controls }));
});
after(async () => { await pool?.end(); });

test('FAQ duplicate across concurrent writes, visibility, partial edits and owner', async () => {
  const results = await Promise.all([call('post', 'faqs', faq), call('post', 'faqs', { ...faq, question: 'LAM sao  de dat lich?' })]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  const { id } = results.find(r => r.status === 201).body.data;
  const edited = await call('patch', 'faqs/' + id, { ...faq, visible: false }).expect(200);
  assert.equal(edited.body.data.visible, false);
  await call('patch', 'faqs/' + id, { visible: true }).expect(200);
  await call('patch', 'faqs/99999', { visible: true }).expect(404);
  const [[row]] = await pool.query('SELECT * FROM faq');
  assert.deepEqual([row.nguoi_cap_nhat_id, row.chu_de, row.trang_thai], [1, 'Đặt lịch', 1]);
  assert.equal((await call('get','faqs')).body.data[0].category, 'booking');
});

test('concurrent reservations, restart, monthly rollover and environment ceiling', async () => {
  let now = Date.parse('2030-01-31T23:59:59+07:00');
  const budget = createControls(pool, database, { ...prices, spendingLimitVnd: 10 }, () => now);
  const state = await budget.updateSettings(1, { limitVnd: 20 });
  assert.equal(state.effectiveLimitVnd, 10);
  const tickets = await Promise.allSettled([1, 2].map(() => budget.reserve(4, 5, state.revision)));
  assert.equal(tickets.find(t => t.status === 'rejected').reason.code, 'CHATBOT_BUDGET_EXCEEDED');
  await budget.settle(tickets.find(t => t.status === 'fulfilled').value, { input: 2, output: 1 });
  await runDatabaseCommand(config, 'migrate');
  const restart = createControls(pool, database, prices, () => now);
  assert.equal((await restart.usage()).spentVnd, 3);
  assert.equal((await restart.settings()).limitVnd, 20);
  now += 1000;
  assert.equal((await budget.usage()).spentVnd, 0);
});

test('switch, cache, history isolation, FAQ invalidation, redaction, provider failure and budget', async () => {
  const { id } = (await call('post', 'faqs', { ...faq, question: 'Câu hỏi dùng để ẩn' }).expect(201)).body.data;
  await call('patch', 'chatbot/settings', { enabled: true, limitVnd: 100000 }).expect(200);
  let calls = 0;
  const service = manageChat({ pool, controls, llm: { async generate({ message }) {
    calls++;
    if (message === 'fail') throw new Error('private');
    return { usage: { input: 1, output: 2 } };
  } }, build: (client, inspect) => ({ async ask({ message }) {
    inspect({ faqs: [{ cau_hoi: faq.question }] });
    await client.generate({ message, maxOutputTokens: 10 });
    return { kind: message === faq.question ? 'answer' : 'outside', answer: 'OK', faq_ids: [1] };
  } }) });
  const body = { message: faq.question };
  await service.ask(body);
  assert.equal((await service.ask(body)).source, 'cache');
  await service.ask({ ...body, history: [{ role: 'user', text: 'private' }] });
  assert.equal(calls, 2);
  await call('patch', 'faqs/' + id, { visible: false }).expect(200);
  await service.ask(body);
  assert.equal(calls, 3);
  assert.match((await service.ask({ message: 'email demo@example.test' })).answer, /nhân viên/);
  await assert.rejects(service.ask({ message: 'fail' }));
  const logs = (await call('get', 'chatbot/logs').expect(200)).body.data;
  assert.equal(logs[0].status, 'error');
  assert.equal(logs[1].status, 'outside');
  assert.doesNotMatch(JSON.stringify(logs), /demo@example|private/);
  const usage = (await call('get','chatbot/usage').expect(200)).body.data;
  assert.deepEqual([usage.reservedVnd, usage.requests, usage.estimated], [0, 5, 1]);
  await call('patch','chatbot/settings', { limitVnd: 1 }).expect(200);
  await assert.rejects(service.ask(body), { code: 'CHATBOT_BUDGET_EXCEEDED' });
  await call('patch','chatbot/settings', { enabled: false }).expect(200);
  await assert.rejects(service.ask(body), { code: 'CHATBOT_DISABLED' });
  assert.equal(calls, 5);
});

test('runtime respects environment off even if admin enables it', async () => {
  const off = await createChatRuntime({ pool, database, env: {} });
  const result = await off.chatbotControls.updateSettings(1, { enabled: true });
  assert.equal(result.effectiveEnabled, false);
});

// Runs with QLDA-33 present. A local provider replaces the network, not the guard or retrieval.
if (existsSync(new URL('../../src/modules/ai-chat/ai-chat.service.js', import.meta.url))) {
  test('QLDA-33 HTTP: RAG, cache invalidation, spending and admin switch', async () => {
    const item = (await call('post','faqs', { ...faq, question: 'Hủy lịch hẹn như thế nào?' }).expect(201)).body.data;
    const prompts = [];
    const runtime = await createChatRuntime({ pool, database,
      env: { CHATBOT_ENABLED: 'true', LLM_API_KEY: 'fake-test-only' },
      provider: { model: 'fake', async generate(input) {
        prompts.push(input.messages.at(-1).text);
        const text = JSON.stringify({ kind: 'answer', answer: 'Chọn lịch hẹn.', faq_ids: [item.id], service_ids: [], package_ids: [] });
        return { text, usage: { input: 200, output: 50 } };
      } },
    });
    const client = request(createApp({ config, pool, ...runtime }));
    const ask = () => client.post('/api/chat').send({ message: item.question });
    await call('patch', 'chatbot/settings', { enabled: true, limitVnd: 50000 }).expect(200);
    await ask().expect(200);
    assert.ok(prompts[0].includes('[FAQ#' + item.id + ']'));
    assert.equal((await ask().expect(200)).body.data.source, 'cache');
    assert.equal(prompts.length, 1);
    await call('patch', 'faqs/' + item.id, { visible: false }).expect(200);
    await ask().expect(200);
    assert.ok(!prompts[1].includes('[FAQ#' + item.id + ']'));
    await call('patch','chatbot/settings', { limitVnd: 1 }).expect(200);
    assert.equal((await ask().expect(503)).body.code, 'CHATBOT_BUDGET_EXCEEDED');
    await call('patch','chatbot/settings', { enabled: false }).expect(200);
    assert.equal((await ask().expect(503)).body.code, 'CHATBOT_DISABLED');
    assert.equal(prompts.length, 2);
  });
}
test('Swagger and Postman cover the same seven admin operations on MySQL', async () => {
  const doc = (await api.get('/api/docs/chatbot-admin.openapi.json').expect(200)).body;
  const file = new URL('../../../tests/postman/Chatbot_Admin.postman_collection.json', import.meta.url);
  const collection = JSON.parse(await readFile(file, 'utf8'));
  const vars = { '$guid': randomBytes(6).toString('hex') };
  const render = text => text.replace(/{{([^}]+)}}/g, (_, key) => vars[key]);
  const seen = new Set();
  for (const { request: req } of collection.item) {
    const path = req.url.replace('{{base_url}}/api/admin/', '');
    const method = req.method.toLowerCase();
    const operation = doc.paths['/' + path.replace('{{faq_id}}', '{id}')][method];
    assert.ok(operation);
    seen.add(operation);
    const body = req.body ? JSON.parse(render(req.body.raw)) : undefined;
    const { data } = (await call(method, render(path), body).expect(method === 'post' ? 201 : 200)).body;
    if (method === 'post') vars.faq_id = data.id;
    if (path === 'chatbot/settings' && method === 'get') vars.enabled = data.enabled;
    if (path.startsWith('faqs/') && method === 'patch') assert.equal(data.visible, false);
  }
  assert.equal(seen.size, 7);
});
