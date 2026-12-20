// QLDA-89 component tests over HTTP with in-memory repositories; NOT the MySQL integration suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { memoryRepository, captureMailer, config, passwordTools } from '../helpers/memory.js';
import { memoryAdminRepository } from '../helpers/admin-memory.js';

const admin = { email: 'admin@example.test', password: 'AdminPassword123!', ho_ten: 'Quản trị', sdt: '0901234567' };
const staff = { email: 'staff@example.test', password: 'StaffPassword123!', ho_ten: 'Nhân viên', sdt: '0907654321', role: 'STAFF' };
async function setup() {
  const repository = memoryRepository();
  const api = request(createApp({ config, repository, mailer: captureMailer(), adminRepository: memoryAdminRepository(repository.rows), adminHash: passwordTools.hash }));
  await api.post('/api/auth/register').send(admin).expect(201);
  repository.rows.get(1).role = 'ADMIN';
  const login = await api.post('/api/auth/login').send({ email: admin.email, password: admin.password }).expect(200);
  return { api, repository, h: `Bearer ${login.body.data.access_token}` };
}

test('admin endpoints require login and the current ADMIN role', async () => {
  const f = await setup();
  await f.api.get('/api/admin/users').expect(401);
  await f.api.get('/api/admin/users').set('Authorization', 'Bearer invalid').expect(401);
  await f.api.post('/api/auth/register').send({ ...admin, email: 'customer@example.test' }).expect(201);
  const c = await f.api.post('/api/auth/login').send({ email: 'customer@example.test', password: admin.password }).expect(200);
  const ch = `Bearer ${c.body.data.access_token}`;
  for (const [method, path] of [['get', '/api/admin/users'], ['get', '/api/admin/users/1'], ['post', '/api/admin/users'], ['patch', '/api/admin/users/2']]) {
    const r = await f.api[method](path).set('Authorization', ch).send({ role: 'ADMIN' }).expect(403); assert.equal(r.body.code, 'FORBIDDEN');
  }
  f.repository.rows.get(2).role = 'STAFF'; await f.api.get('/api/admin/users').set('Authorization', ch).expect(403);
  // Role is re-read from DB: demoted admin loses access with the same token.
  f.repository.rows.get(2).role = 'ADMIN'; await f.api.get('/api/admin/users').set('Authorization', ch).expect(200);
});
test('admin lists, filters, creates and reads accounts without secrets', async () => {
  const f = await setup();
  const created = await f.api.post('/api/admin/users').set('Authorization', f.h).send(staff).expect(201);
  assert.equal(created.body.data.role, 'STAFF'); assert.equal(created.body.data.password_hash, undefined);
  await f.api.post('/api/admin/users').set('Authorization', f.h).send(staff).expect(409);
  for (const body of [{ ...staff, role: undefined }, { ...staff, trang_thai: 0 }, { ...staff, password: 'short' }, {}]) {
    const r = await f.api.post('/api/admin/users').set('Authorization', f.h).send(body).expect(400); assert.equal(r.body.code, 'VALIDATION_ERROR');
  }
  const login = await f.api.post('/api/auth/login').send({ email: staff.email, password: staff.password }).expect(200);
  assert.equal(login.body.data.user.role, 'STAFF');
  const list = await f.api.get('/api/admin/users?role=STAFF').set('Authorization', f.h).expect(200);
  assert.equal(list.body.success, true); assert.deepEqual(list.body.data.map(u => u.email), [staff.email]);
  assert.deepEqual(list.body.pagination, { page: 1, limit: 20, total: 1, total_pages: 1 });
  assert.equal(JSON.stringify((await f.api.get('/api/admin/users').set('Authorization', f.h).expect(200)).body).includes('password_hash'), false);
  await f.api.get('/api/admin/users?limit=500').set('Authorization', f.h).expect(400);
  assert.equal((await f.api.get('/api/admin/users/2').set('Authorization', f.h).expect(200)).body.data.email, staff.email);
  await f.api.get('/api/admin/users/99').set('Authorization', f.h).expect(404);
  await f.api.get('/api/admin/users/abc').set('Authorization', f.h).expect(400);
});
test('admin edits, locks/unlocks and changes roles with safety rules', async () => {
  const f = await setup();
  await f.api.post('/api/admin/users').set('Authorization', f.h).send(staff).expect(201);
  const edited = await f.api.patch('/api/admin/users/2').set('Authorization', f.h).send({ ho_ten: 'Tên mới', sdt: null }).expect(200);
  assert.equal(edited.body.data.ho_ten, 'Tên mới'); assert.equal(edited.body.data.sdt, null);
  for (const body of [{}, { email: 'x@example.test' }, { password: 'NewPassword123!' }, { trang_thai: 5 }]) await f.api.patch('/api/admin/users/2').set('Authorization', f.h).send(body).expect(400);
  // Lock: login and existing tokens stop working immediately; unlock restores login.
  const s = await f.api.post('/api/auth/login').send({ email: staff.email, password: staff.password }).expect(200);
  await f.api.patch('/api/admin/users/2').set('Authorization', f.h).send({ trang_thai: 0 }).expect(200);
  await f.api.get('/api/users/me').set('Authorization', `Bearer ${s.body.data.access_token}`).expect(401);
  await f.api.post('/api/auth/login').send({ email: staff.email, password: staff.password }).expect(401);
  await f.api.patch('/api/admin/users/2').set('Authorization', f.h).send({ trang_thai: 1 }).expect(200);
  await f.api.post('/api/auth/login').send({ email: staff.email, password: staff.password }).expect(200);
  // Self-protection and last-admin protection.
  assert.equal((await f.api.patch('/api/admin/users/1').set('Authorization', f.h).send({ trang_thai: 0 }).expect(409)).body.code, 'SELF_ACCESS_CHANGE');
  assert.equal((await f.api.patch('/api/admin/users/1').set('Authorization', f.h).send({ role: 'STAFF' }).expect(409)).body.code, 'SELF_ACCESS_CHANGE');
  await f.api.patch('/api/admin/users/99').set('Authorization', f.h).send({ trang_thai: 0 }).expect(404);
  await f.api.patch('/api/admin/users/2').set('Authorization', f.h).send({ role: 'ADMIN' }).expect(200);
  const s2 = await f.api.post('/api/auth/login').send({ email: staff.email, password: staff.password }).expect(200);
  const h2 = `Bearer ${s2.body.data.access_token}`;
  await f.api.patch('/api/admin/users/1').set('Authorization', h2).send({ role: 'STAFF' }).expect(200);
  // Admin 1 is now STAFF: the old token no longer grants admin access.
  await f.api.get('/api/admin/users').set('Authorization', f.h).expect(403);
  // Only admin 2 remains; locking it via another path is impossible (self), and it cannot lose the last admin.
  assert.equal((await f.api.patch('/api/admin/users/2').set('Authorization', h2).send({ role: 'CUSTOMER' }).expect(409)).body.code, 'SELF_ACCESS_CHANGE');
});
test('website cookie session: admin reads with cookie, writes need CSRF, responses are not cached', async () => {
  const repository = memoryRepository(), origin = config.corsOrigin;
  const app = createApp({ config, repository, mailer: captureMailer(), adminRepository: memoryAdminRepository(repository.rows), adminHash: passwordTools.hash });
  await request(app).post('/api/auth/register').send(admin).expect(201);
  await request(app).post('/api/auth/register').send({ ...admin, email: 'customer@example.test' }).expect(201);
  repository.rows.get(1).role = 'ADMIN';
  const login = async (agent, email) => {
    const csrf = async () => (await agent.get('/api/auth/csrf').set('Origin', origin).set('X-Auth-Mode', 'cookie').expect(200)).body.data.csrf_token;
    const anonymous = await csrf(); // fetch first: the agent attaches cookies when the request is created
    await agent.post('/api/auth/login').set('Origin', origin).set('X-Auth-Mode', 'cookie').set('X-CSRF-Token', anonymous).send({ email, password: admin.password }).expect(200);
    return csrf();
  };
  const a = request.agent(app), token = await login(a, admin.email);
  const list = await a.get('/api/admin/users').expect(200);
  assert.equal(list.body.data.length, 2); assert.equal(list.headers['cache-control'], 'no-store');
  // Write without CSRF/Origin is rejected before reaching the admin service.
  assert.match((await a.patch('/api/admin/users/2').send({ trang_thai: 0 }).expect(403)).body.code, /^CSRF_/);
  assert.match((await a.post('/api/admin/users').set('Origin', 'https://evil.example').set('X-CSRF-Token', token).send(staff).expect(403)).body.code, /^CSRF_/);
  assert.equal(repository.rows.get(2).trang_thai, 1);
  await a.patch('/api/admin/users/2').set('Origin', origin).set('X-CSRF-Token', token).send({ trang_thai: 0 }).expect(200);
  await a.post('/api/admin/users').set('Origin', origin).set('X-CSRF-Token', token).send(staff).expect(201);
  // Cookie and Bearer together are ambiguous; a customer cookie session is forbidden.
  await a.get('/api/admin/users').set('Authorization', 'Bearer x').expect(400);
  repository.rows.get(2).trang_thai = 1;
  const c = request.agent(app); await login(c, 'customer@example.test');
  await c.get('/api/admin/users').expect(403);
});
