import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { config, memoryRepository, captureMailer } from '../helpers/memory.js';

function setup(options = {}) {
  const logs = [];
  const api = request(createApp({
    config, repository: memoryRepository(), mailer: captureMailer(),
    logRequest: entry => logs.push(entry), ...options,
  }));
  return { api, logs };
}

function assertLocalRefs(spec, value = spec) {
  if (!value || typeof value !== 'object') return;
  if (value.$ref) {
    assert.match(value.$ref, /^#\//);
    const target = value.$ref.slice(2).split('/').reduce((node, key) => node?.[key], spec);
    assert.ok(target, value.$ref);
  }
  for (const child of Object.values(value)) assertLocalRefs(spec, child);
}

test('Swagger serves both contracts and local assets with CSP and no production mount', async () => {
  const { api } = setup();
  const page = await api.get('/api/docs').expect(200);
  assert.match(page.headers['content-security-policy'], /script-src 'self'/);
  assert.match(page.text, /swagger-ui-bundle.js/);
  for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js', 'swagger-ui-standalone-preset.js', 'init.js']) {
    await api.get('/api/docs/' + file).expect(200);
  }
  const account = (await api.get('/api/docs/account.openapi.json').expect(200)).body;
  const catalog = (await api.get('/api/docs/service-catalog.openapi.json').expect(200)).body;
  for (const spec of [account, catalog]) {
    assert.equal(spec.servers[0].url, '/');
    assertLocalRefs(spec);
  }
  assert.deepEqual(Object.keys(account.paths['/api/auth/login'].post.responses),
    ['200', '400', '401', '403', '413', '415', '429', '500']);
  assert.equal(Object.keys(catalog.paths).length, 6);
  assert.ok(catalog.paths['/api/packages/{id}'].get.responses[429]);
  const production = setup({ config: { ...config, nodeEnv: 'production' } });
  for (const path of ['/api/docs', '/api/docs/account.openapi.json']) {
    await production.api.get(path).expect(404);
  }
});

test('request logs correlate success and failures without copying client or DB data', async () => {
  const privateValue = 'PRIVATE-value-never-log';
  const { api, logs } = setup({
    catalogRepository: {
      list: async () => {
        const error = new Error(privateValue);
        error.sql = privateValue;
        error.code = 'ER_BAD_FIELD_ERROR';
        throw error;
      },
      detail: async () => null,
    },
  });
  const ok = await api.get('/api/health?api_key=' + privateValue).set('X-Request-ID', privateValue).expect(200);
  const missing = await api.get('/api/services/54321').expect(404);
  const invalidJson = await api.post('/api/auth/login').type('json').send('{"password":"' + privateValue).expect(400);
  const unauthenticated = await api.get('/api/auth/workspaces/admin')
    .set('Authorization', 'Bearer ' + privateValue).expect(401);
  const dbFailure = await api.get('/api/services?search=' + privateValue).expect(500);
  const unknown = await api.get('/api/' + privateValue).set('Cookie', 'extra=' + privateValue).expect(404);

  for (const [index, res] of [ok, missing, invalidJson, unauthenticated, dbFailure, unknown].entries()) {
    assert.equal(res.headers['x-request-id'], logs[index].requestId);
    assert.match(logs[index].requestId, /^[\da-f-]{36}$/);
    assert.ok(logs[index].durationMs >= 0);
    assert.equal(logs[index].status, res.status);
  }
  assert.deepEqual(logs.map(log => log.level), ['info', 'warn', 'warn', 'warn', 'error', 'warn']);
  assert.equal(logs[1].route, '/api/services/:id');
  assert.equal(logs[5].route, 'unmatched');
  assert.deepEqual(logs.map(log => log.code), [undefined, 'NOT_FOUND', 'INVALID_JSON', 'UNAUTHORIZED', 'INTERNAL_ERROR', 'NOT_FOUND']);
  assert.equal(JSON.stringify(logs).includes(privateValue), false);
  assert.equal(JSON.stringify(logs).includes('54321'), false);
  assert.deepEqual(Object.keys(dbFailure.body).sort(), ['code', 'data', 'message', 'success']);
  assert.equal(dbFailure.body.code, 'INTERNAL_ERROR');
  assert.equal(JSON.stringify(dbFailure.body).includes(privateValue), false);
});

test('429 produced by the route limiter is correlated with its public error code', async () => {
  const { api, logs } = setup({ config: { ...config, rateLimits: { catalog: 1 } },
    catalogRepository: { list: async () => ({ data: [], total: 0 }) },
  });
  await api.get('/api/services').expect(200);
  const res = await api.get('/api/categories').expect(429);
  assert.equal(logs[1].requestId, res.headers['x-request-id']);
  assert.equal(logs[1].route, '/api/categories');
  assert.equal(logs[1].code, res.body.code);
});
