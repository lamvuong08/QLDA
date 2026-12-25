import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { memoryRepository, captureMailer, config } from '../helpers/memory.js';

const base = '/api/admin';
const faq = { category: 'booking', question: 'Đặt lịch?', answer: 'Chọn ngày và giờ.', visible: true };
const endpoints = [
  ['get', '/faqs'], ['post', '/faqs'], ['patch', '/faqs/1'], ['get', '/chatbot/settings'],
  ['patch', '/chatbot/settings'], ['get', '/chatbot/logs'], ['get', '/chatbot/usage'],
];

async function setup(options = {}) {
  const repository = memoryRepository();
  const api = request(createApp({ config, repository, mailer: captureMailer(), ...options }));
  const login = { email: 'admin@example.test', password: 'AdminPassword123!' };
  await api.post('/api/auth/register').send({ ...login, ho_ten: 'Admin', sdt: '0901234567' }).expect(201);
  const user = repository.rows.get(1);
  user.role = 'ADMIN';
  const response = await api.post('/api/auth/login').send(login).expect(200);
  return { api, user, headers: { Authorization: 'Bearer ' + response.body.data.access_token } };
}

test('QLDA-26 all routes require login and current ADMIN role', async () => {
  const { api, user, headers } = await setup();
  for (const [method, path] of endpoints) {
    await api[method](base + path).expect(401);
    for (const role of ['CUSTOMER', 'STAFF']) {
      user.role = role;
      await api[method](base + path).set(headers).expect(403);
    }
  }
});

test('QLDA-26 validates FAQ, editor identity, visibility and settings at HTTP boundary', async () => {
  const calls = [];
  const record = async (...args) => { calls.push(args); return {}; };
  const { api, headers } = await setup({ chatbotAdminService: {
    createFaq: record, updateFaq: record, updateSettings: record,
  } });
  const post = body => api.post(base + '/faqs').set(headers).send(body);
  const patch = (path, body) => api.patch(base + path).set(headers).send(body);
  for (const extra of [{ question: ' ' }, { answer: '' }, { category: 'bad' }, { visible: 1 }, { editor: 2 }]) {
    await post({ ...faq, ...extra }).expect(400);
  }
  await patch('/faqs/0', { visible: false }).expect(400);
  await patch('/faqs/1', {}).expect(400);
  for (const body of [{}, { enabled: 'false' }, { limitVnd: -1 }, { apiKey: 'x' }]) {
    await patch('/chatbot/settings', body).expect(400);
  }
  await post({ ...faq, question: ' Đặt lịch? ' }).expect(201);
  await patch('/faqs/2', { visible: false }).expect(200);
  await patch('/chatbot/settings', { enabled: false }).expect(200);
  assert.deepEqual(calls, [[1, faq], [1, 2, { visible: false }], [1, { enabled: false }]]);
});

test('QLDA-26 lists FAQs in bounded pages', async () => {
  const pool = { query: async (_sql, params) => {
    assert.deepEqual(params, [10, 10]);
    return [[{ id: 1, ...faq, visible: 0 }]];
  } };
  const { api, headers } = await setup({ pool });
  await api.get(base + '/faqs?limit=101').set(headers).expect(400);
  const res = await api.get(base + '/faqs?page=2&limit=10').set(headers).expect('Cache-Control', 'no-store').expect(200);
  assert.equal(res.body.data[0].visible, false);
});
