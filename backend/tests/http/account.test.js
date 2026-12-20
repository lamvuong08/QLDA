// Component tests with in-memory repository; NOT the MySQL integration suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { authorize } from '../../src/middlewares/authorize.js';
import { memoryRepository, captureMailer, config } from '../helpers/memory.js';
const data = { email: 'http@example.test', password: 'HttpPassword123!', ho_ten: 'HTTP Test', sdt: '0901234567' };
function setup(overrides = {}) {
  const repository = memoryRepository(), mailer = captureMailer();
  const app = createApp({ config: { ...config, ...overrides }, repository, mailer, testRoutes(app, authenticate) {
    app.get('/test/admin', authenticate, authorize('ADMIN'), (_req, res) => res.json({ ok: true }));
    app.get('/test/broken', () => { throw new Error('secret mysql password'); });
  } });
  return { app, repository, mailer, api: request(app) };
}
test('HTTP account lifecycle and safe responses', async () => {
  const f = setup();
  const r = await f.api.post('/api/auth/register').send({ ...data, email: '  HTTP@EXAMPLE.TEST ' }).expect(201);
  assert.equal(r.body.data.email, data.email); assert.equal(r.body.data.password_hash, undefined);
  await f.api.post('/api/auth/register').send(data).expect(409);
  const login = await f.api.post('/api/auth/login').send({ email: data.email, password: data.password }).expect(200);
  const header = `Bearer ${login.body.data.access_token}`;
  assert.equal((await f.api.get('/api/users/me').set('Authorization', header).expect(200)).body.data.hoso, null);
  const u = await f.api.patch('/api/users/me').set('Authorization', header).send({ ho_ten: 'Updated', ngay_sinh: '2000-01-01', gioi_tinh: 'NAM' }).expect(200);
  assert.equal(u.body.data.hoso.gioi_tinh, 'NAM');
  await f.api.patch('/api/users/me').set('Authorization', header).send({ role: 'ADMIN' }).expect(400);
  await f.api.patch('/api/users/me/password').set('Authorization', header).send({ current_password: 'wrong', new_password: 'NewPassword123!' }).expect(401);
  await f.api.patch('/api/users/me/password').set('Authorization', header).send({ current_password: data.password, new_password: 'NewPassword123!' }).expect(200);
  await f.api.post('/api/auth/login').send({ email: data.email, password: data.password }).expect(401);
  await f.api.post('/api/auth/login').send({ email: data.email, password: 'NewPassword123!' }).expect(200);
});
test('HTTP invalid inputs, injection, malformed/large JSON and sanitized errors', async () => {
  const f = setup();
  for (const body of [{}, { ...data, role: 'ADMIN' }, { ...data, role: 'STAFF' }, { ...data, email: "' OR 1=1 --" }, { ...data, password: 'short' }]) await f.api.post('/api/auth/register').send(body).expect(400);
  await f.api.post('/api/auth/login').set('Content-Type', 'application/json').send('{bad').expect(400);
  await f.api.post('/api/auth/register').send({ ho_ten: 'x'.repeat(40000) }).expect(413);
  await f.api.get('/missing').expect(404);
  const error = await f.api.get('/test/broken').expect(500); assert.equal(JSON.stringify(error.body).includes('mysql password'), false);
  const health = await f.api.get('/api/health').expect(200); assert.equal(health.headers['x-powered-by'], undefined); assert.ok(health.headers['x-content-type-options']);
});
test('HTTP authentication enforces latest account status and permissions', async () => {
  const f = setup(); await f.api.post('/api/auth/register').send(data).expect(201);
  const login = await f.api.post('/api/auth/login').send({ email: data.email, password: data.password }).expect(200);
  const h = `Bearer ${login.body.data.access_token}`;
  await f.api.get('/api/users/me').expect(401); await f.api.get('/api/users/me').set('Authorization', 'Bearer invalid').expect(401);
  const expired = jwt.sign({}, config.jwtSecret, { subject: '1', issuer: 'moc-an-spa', audience: 'moc-an-spa-client', expiresIn: -1 });
  await f.api.get('/api/users/me').set('Authorization', `Bearer ${expired}`).expect(401);
  await f.api.get('/test/admin').set('Authorization', h).expect(403);
  f.repository.rows.get(1).role = 'STAFF'; await f.api.get('/test/admin').set('Authorization', h).expect(403);
  f.repository.rows.get(1).role = 'ADMIN'; await f.api.get('/test/admin').set('Authorization', h).expect(200);
  f.repository.rows.get(1).trang_thai = 0; await f.api.get('/api/users/me').set('Authorization', h).expect(401);
});
test('HTTP reset lifecycle and uniform forgot response', async () => {
  const f = setup(); await f.api.post('/api/auth/register').send(data).expect(201);
  const known = await f.api.post('/api/auth/forgot-password').send({ email: data.email }).expect(200);
  const unknown = await f.api.post('/api/auth/forgot-password').send({ email: 'unknown@example.test' }).expect(200);
  assert.deepEqual(known.body, unknown.body); assert.equal(JSON.stringify(known.body).includes('token'), false);
  const token = new URL(f.mailer.messages[0].url).searchParams.get('token');
  await f.api.post('/api/auth/reset-password').send({ token, password: 'ResetPassword123!' }).expect(200);
  await f.api.post('/api/auth/reset-password').send({ token, password: 'ResetPassword123!' }).expect(400);
  await f.api.post('/api/auth/login').send({ email: data.email, password: 'ResetPassword123!' }).expect(200);
});
test('HTTP rate limits register/login/forgot/reset/change', async () => {
  const f = setup({ rateLimits: { register: 1, login: 1, forgot: 1, reset: 1, change: 1 } });
  for (const path of ['/api/auth/register', '/api/auth/login', '/api/auth/forgot-password', '/api/auth/reset-password', '/api/users/me/password']) {
    const method = path.includes('/users/') ? 'patch' : 'post'; await f.api[method](path).send({});
    const response = await f.api[method](path).send({}).expect(429); assert.equal(response.body.code, 'RATE_LIMITED');
  }
});
test('production never mounts injected debug routes', async () => {
  const f = setup({ nodeEnv: 'production' }); await f.api.get('/test/admin').expect(404);
});

test('QLDA-12 HTTP registration validates before persistence and normalizes +84', async () => {
  const f = setup({ rateLimits: { register: 100 } });
  for (const body of [{ ...data, sdt: undefined },{ ...data, sdt: '' },{ ...data, sdt: '0201234567' },{ ...data, password: '        ' },{ ...data, password: 'a'.repeat(73) },{ ...data, password: 'ắ'.repeat(25) },{ ...data, confirmPassword: data.password }]) {
    const r = await f.api.post('/api/auth/register').send(body).expect(400); assert.equal(r.body.code,'VALIDATION_ERROR');
  }
  assert.equal(f.repository.rows.size,0);
  const r = await f.api.post('/api/auth/register').send({ ...data,sdt:'+84 (901) 234-567',password:'ắ'.repeat(24) }).expect(201);
  assert.equal(r.body.data.sdt,'0901234567'); assert.equal(r.body.data.role,'CUSTOMER');
  await f.api.post('/api/auth/login').send({ email:data.email,password:'ắ'.repeat(24) }).expect(200);
});
test('QLDA-12 CORS preflight exposes only the configured origin', async () => {
  const f = setup();
  const r = await f.api.options('/api/auth/register').set('Origin',config.corsOrigin).set('Access-Control-Request-Method','POST').set('Access-Control-Request-Headers','content-type').expect(204);
  assert.equal(r.headers['access-control-allow-origin'],config.corsOrigin);
  const other = await f.api.options('/api/auth/register').set('Origin','http://untrusted.example.test').set('Access-Control-Request-Method','POST').expect(204);
  assert.notEqual(other.headers['access-control-allow-origin'],'http://untrusted.example.test');
});
