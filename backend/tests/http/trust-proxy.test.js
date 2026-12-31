import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { config, memoryRepository, captureMailer } from '../helpers/memory.js';

// Supertest connects from loopback, exactly like Nginx on the VPS.
test('QLDA-58 rate limits count each visitor behind the local proxy separately', async () => {
  const api = request(createApp({
    config: { ...config, rateLimits: { login: 2 } }, repository: memoryRepository(), mailer: captureMailer(),
  }));
  const login = ip => api.post('/api/auth/login').set('X-Forwarded-For', ip)
    .send({ email: 'nobody@example.test', password: 'WrongPassword123!' });
  assert.equal((await login('203.0.113.10')).status, 401);
  assert.equal((await login('203.0.113.10')).status, 401);
  assert.equal((await login('203.0.113.10')).status, 429);
  assert.equal((await login('203.0.113.20')).status, 401);
});
