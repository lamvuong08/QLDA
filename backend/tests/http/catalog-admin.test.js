// QLDA-22 HTTP component tests with in-memory repositories; NOT the MySQL integration suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createTokens } from '../../src/utils/jwt.js';
import { memoryRepository, captureMailer, config } from '../helpers/memory.js';
import { memoryCatalogAdminRepository } from '../helpers/catalog-admin-memory.js';

const service = { danhmuc_id: 1, ten_dich_vu: 'Massage thư giãn', don_gia: 450000, thoi_luong: 60, mo_ta_ngan: 'Thư giãn toàn thân' };
const pkg = { dichvu_id: 1, ten_goi: 'Gói An Nhiên', so_buoi: 5, don_gia: 2000000, thoi_han_ngay: 90, chinh_sach: 'Dùng trong 90 ngày' };
async function setup() {
  const users = memoryRepository(), catalog = memoryCatalogAdminRepository();
  for (const role of ['ADMIN', 'STAFF', 'CUSTOMER']) {
    const u = await users.create({ email: `${role.toLowerCase()}@example.test`, ho_ten: role, password_hash: 'x' });
    u.role = role;
  }
  const tokens = createTokens(config);
  const as = id => `Bearer ${tokens.sign(users.rows.get(id))}`;
  const api = request(createApp({ config, repository: users, catalogAdminRepository: catalog, mailer: captureMailer() }));
  return { api, users, catalog, admin: as(1), staff: as(2), customer: as(3) };
}

test('every admin catalog route requires a signed-in ADMIN (role re-read from DB)', async () => {
  const f = await setup();
  const routes = [['get', '/api/admin/categories'], ['get', '/api/admin/services'], ['get', '/api/admin/services/1'], ['post', '/api/admin/services'], ['patch', '/api/admin/services/1'],
    ['get', '/api/admin/packages'], ['get', '/api/admin/packages/1'], ['post', '/api/admin/packages'], ['patch', '/api/admin/packages/1']];
  for (const [method, path] of routes) {
    await f.api[method](path).send({}).expect(401);
    for (const header of [f.staff, f.customer]) assert.equal((await f.api[method](path).set('Authorization', header).send({}).expect(403)).body.code, 'FORBIDDEN');
  }
  f.users.rows.get(1).role = 'STAFF';
  await f.api.get('/api/admin/services').set('Authorization', f.admin).expect(403);
  f.users.rows.get(1).role = 'ADMIN'; f.users.rows.get(1).trang_thai = 0;
  await f.api.get('/api/admin/services').set('Authorization', f.admin).expect(401);
});

test('admin adds, edits and hides services; hidden rows stay listed for admins', async () => {
  const f = await setup();
  const created = await f.api.post('/api/admin/services').set('Authorization', f.admin).send(service).expect(201);
  assert.equal(created.headers.location, '/api/admin/services/1'); assert.equal(created.headers['cache-control'], 'no-store');
  assert.equal(created.body.data.don_gia, '450000'); assert.equal(created.body.data.trang_thai, 1);
  assert.equal((await f.api.post('/api/admin/services').set('Authorization', f.admin).send(service).expect(409)).body.code, 'DUPLICATE_NAME');
  assert.equal((await f.api.post('/api/admin/services').set('Authorization', f.admin).send({ ...service, ten_dich_vu: 'Khác', danhmuc_id: 9 }).expect(400)).body.code, 'CATEGORY_NOT_FOUND');
  for (const body of [{}, { ...service, don_gia: -1 }, { ...service, trang_thai: 5 }, { ...service, password_hash: 'x' }]) {
    assert.equal((await f.api.post('/api/admin/services').set('Authorization', f.admin).send(body).expect(400)).body.code, 'VALIDATION_ERROR');
  }
  const edited = await f.api.patch('/api/admin/services/1').set('Authorization', f.admin).send({ don_gia: '500000.00', thoi_luong: 75 }).expect(200);
  assert.equal(edited.body.data.don_gia, '500000.00'); assert.equal(edited.body.data.thoi_luong, 75);
  await f.api.patch('/api/admin/services/1').set('Authorization', f.admin).send({ trang_thai: 0 }).expect(200);
  const hidden = await f.api.get('/api/admin/services?trang_thai=0').set('Authorization', f.admin).expect(200);
  assert.deepEqual(hidden.body.data.map(s => s.dichvu_id), [1]); assert.deepEqual(hidden.body.pagination, { page: 1, limit: 20, total: 1, total_pages: 1 });
  assert.equal((await f.api.get('/api/admin/services/1').set('Authorization', f.admin).expect(200)).body.data.trang_thai, 0);
  await f.api.get('/api/admin/services/99').set('Authorization', f.admin).expect(404);
  await f.api.patch('/api/admin/services/abc').set('Authorization', f.admin).send({ trang_thai: 1 }).expect(400);
  assert.equal((await f.api.get('/api/admin/categories').set('Authorization', f.admin).expect(200)).body.data.find(c => c.danhmuc_id === 1).so_dich_vu, 1);
});

test('admin adds, edits and hides packages; a sold package cannot move to another service', async () => {
  const f = await setup();
  await f.api.post('/api/admin/services').set('Authorization', f.admin).send(service).expect(201);
  await f.api.post('/api/admin/services').set('Authorization', f.admin).send({ ...service, ten_dich_vu: 'Đá nóng' }).expect(201);
  const created = await f.api.post('/api/admin/packages').set('Authorization', f.admin).send(pkg).expect(201);
  assert.equal(created.headers.location, '/api/admin/packages/1'); assert.equal(created.body.data.ten_dich_vu, 'Massage thư giãn');
  assert.equal((await f.api.post('/api/admin/packages').set('Authorization', f.admin).send({ ...pkg, so_buoi: 1 }).expect(400)).body.code, 'VALIDATION_ERROR');
  assert.equal((await f.api.post('/api/admin/packages').set('Authorization', f.admin).send({ ...pkg, ten_goi: 'Khác', dichvu_id: 9 }).expect(400)).body.code, 'SERVICE_NOT_FOUND');
  assert.equal((await f.api.patch('/api/admin/packages/1').set('Authorization', f.admin).send({ dichvu_id: 2 }).expect(200)).body.data.dichvu_id, 2);
  f.catalog.soldPackages.add(1);
  assert.equal((await f.api.patch('/api/admin/packages/1').set('Authorization', f.admin).send({ dichvu_id: 1 }).expect(409)).body.code, 'PACKAGE_IN_USE');
  assert.equal((await f.api.patch('/api/admin/packages/1').set('Authorization', f.admin).send({ trang_thai: 0, so_buoi: 6 }).expect(200)).body.data.trang_thai, 0);
  const list = await f.api.get('/api/admin/packages?service_id=2').set('Authorization', f.admin).expect(200);
  assert.deepEqual(list.body.data.map(p => [p.goi_id, p.trang_thai, p.so_buoi]), [[1, 0, 6]]);
  await f.api.get('/api/admin/packages?category_id=1').set('Authorization', f.admin).expect(400);
});

test('admin catalog writes are not exposed on the public catalog paths', async () => {
  const f = await setup();
  for (const kind of ['services', 'packages']) await f.api.post(`/api/${kind}`).set('Authorization', f.admin).send({}).expect(404);
});
