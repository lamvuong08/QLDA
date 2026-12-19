import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { config, memoryRepository, captureMailer } from '../helpers/memory.js';

test('catalog allows matching CORS preflight without charging the read quota', async () => {
  const catalogRepository = {
    list: async () => ({ data: [], total: 0 }),
  };
  const api = request(createApp({
    config: { ...config, rateLimits: { catalog: 2 } },
    repository: memoryRepository(),
    mailer: captureMailer(),
    catalogRepository,
  }));
  const preflight = origin => api.options('/api/services')
    .set('Origin', origin)
    .set('Access-Control-Request-Method', 'GET')
    .set('Access-Control-Request-Headers', 'x-auth-mode');
  const allowed = await preflight(config.corsOrigin).expect(204);
  assert.equal(allowed.headers['access-control-allow-origin'], config.corsOrigin);
  assert.equal(allowed.headers['access-control-allow-credentials'], 'true');
  const denied = await preflight('http://other.example.test').expect(204);
  assert.equal(denied.headers['access-control-allow-origin'], undefined);
  assert.equal(denied.headers['access-control-allow-credentials'], undefined);

  await api.get('/api/services').set('Origin', config.corsOrigin).expect(200);
  await api.get('/api/packages').expect(200);
  const limited = await api.get('/api/categories').set('Origin', config.corsOrigin).expect(429);
  assert.equal(limited.body.code, 'RATE_LIMITED');
  assert.equal(limited.headers['access-control-allow-origin'], config.corsOrigin);
  assert.ok(limited.headers['retry-after']);
  await api.get('/api/health').expect(200);
});
