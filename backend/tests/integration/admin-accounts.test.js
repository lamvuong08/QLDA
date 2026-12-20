// QLDA-89 MySQL integration: real SQL, transaction locking and the `user` table constraints.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { loadTestConfig, assertTestDatabase, setupTestDatabase } from '../../scripts/test-database.js';
import { createPool } from '../../src/config/database.js';
import { createApp } from '../../src/app.js';
import { hashPassword, comparePassword } from '../../src/utils/password.js';

describe('QLDA-89 admin account API on MySQL', { concurrency: false }, () => {
  let config, pool, api, header, adminId;
  const prefix = `qlda89-it-${randomBytes(6).toString('hex')}-`;
  const password = 'IntegrationPassword123!';
  const email = name => `${prefix}${name}@example.test`;
  before(async () => {
    config = loadTestConfig(); await setupTestDatabase(config);
    pool = createPool(config);
    api = request(createApp({ config: { ...config, rateLimits: { register: 100, login: 100 } }, pool, mailer: { enabled: false }, adminHash: v => hashPassword(v, 4) }));
    const [r] = await pool.execute("INSERT INTO `user` (email, password_hash, ho_ten, role, trang_thai) VALUES (?, ?, 'IT Admin', 'ADMIN', 1)", [email('admin'), await hashPassword(password, 4)]);
    adminId = r.insertId;
    const login = await api.post('/api/auth/login').send({ email: email('admin'), password }).expect(200);
    header = `Bearer ${login.body.data.access_token}`;
  });
  after(async () => {
    if (!pool) return;
    try {
      assertTestDatabase(config);
      await pool.execute('DELETE FROM `user` WHERE email LIKE ?', [`${prefix}%@example.test`]);
    } finally { await pool.end(); }
  });
  it('creates a STAFF account with bcrypt hash and normalized phone', async () => {
    const r = await api.post('/api/admin/users').set('Authorization', header).send({ email: email('staff').toUpperCase(), password, ho_ten: 'IT Staff', sdt: '+84 907 654 321', role: 'STAFF' }).expect(201);
    assert.equal(r.body.data.email, email('staff')); assert.equal(r.body.data.sdt, '0907654321'); assert.equal(r.body.data.password_hash, undefined);
    const [[row]] = await pool.execute('SELECT role, trang_thai, password_hash FROM `user` WHERE user_id = ?', [r.body.data.user_id]);
    assert.equal(row.role, 'STAFF'); assert.equal(row.trang_thai, 1); assert.equal(await comparePassword(password, row.password_hash), true);
    await api.post('/api/admin/users').set('Authorization', header).send({ email: email('staff'), password, ho_ten: 'Dup', role: 'STAFF' }).expect(409);
  });
  it('lists with search/role/status filters, escaped LIKE and pagination', async () => {
    const r = await api.get('/api/admin/users').query({ search: prefix, role: 'STAFF', trang_thai: '1', limit: '1' }).set('Authorization', header).expect(200);
    assert.deepEqual(r.body.data.map(u => u.email), [email('staff')]); assert.equal(r.body.pagination.total, 1);
    assert.equal(JSON.stringify(r.body).includes('password_hash'), false);
    const wildcard = await api.get('/api/admin/users').query({ search: `${prefix}%` }).set('Authorization', header).expect(200);
    assert.equal(wildcard.body.pagination.total, 0);
  });
  it('locks (clearing reset token), unlocks and changes role in the database', async () => {
    const [[staff]] = await pool.execute('SELECT user_id FROM `user` WHERE email = ?', [email('staff')]);
    await pool.execute("UPDATE `user` SET reset_token_hash = ?, reset_token_expires_at = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE user_id = ?", [randomBytes(32).toString('hex'), staff.user_id]);
    await api.patch(`/api/admin/users/${staff.user_id}`).set('Authorization', header).send({ trang_thai: 0 }).expect(200);
    const [[locked]] = await pool.execute('SELECT trang_thai, reset_token_hash, reset_token_expires_at FROM `user` WHERE user_id = ?', [staff.user_id]);
    assert.deepEqual(locked, { trang_thai: 0, reset_token_hash: null, reset_token_expires_at: null });
    await api.post('/api/auth/login').send({ email: email('staff'), password }).expect(401);
    const r = await api.patch(`/api/admin/users/${staff.user_id}`).set('Authorization', header).send({ trang_thai: 1, role: 'ADMIN', ho_ten: 'IT Staff 2' }).expect(200);
    assert.equal(r.body.data.role, 'ADMIN'); assert.equal(r.body.data.ho_ten, 'IT Staff 2');
    await api.patch(`/api/admin/users/${staff.user_id}`).set('Authorization', header).send({ role: 'STAFF' }).expect(200);
  });
  it('refuses self demotion/lock', async () => {
    for (const body of [{ trang_thai: 0 }, { role: 'STAFF' }]) {
      assert.equal((await api.patch(`/api/admin/users/${adminId}`).set('Authorization', header).send(body).expect(409)).body.code, 'SELF_ACCESS_CHANGE');
    }
  });
  it('two admins demoting each other concurrently leave exactly one active admin', async t => {
    const [[{ others }]] = await pool.execute("SELECT COUNT(*) AS others FROM `user` WHERE role = 'ADMIN' AND trang_thai = 1 AND email NOT LIKE ?", [`${prefix}%`]);
    if (Number(others) > 0) return t.skip('test schema has other active admins');
    const r = await api.post('/api/admin/users').set('Authorization', header).send({ email: email('admin2'), password, ho_ten: 'IT Admin 2', role: 'ADMIN' }).expect(201);
    const login = await api.post('/api/auth/login').send({ email: email('admin2'), password }).expect(200);
    const results = await Promise.all([
      api.patch(`/api/admin/users/${r.body.data.user_id}`).set('Authorization', header).send({ role: 'STAFF' }),
      api.patch(`/api/admin/users/${adminId}`).set('Authorization', `Bearer ${login.body.data.access_token}`).send({ role: 'STAFF' }),
    ]);
    assert.deepEqual(results.map(x => x.status).sort(), [200, 409]);
    assert.equal(results.find(x => x.status === 409).body.code, 'LAST_ADMIN');
    const [[{ n }]] = await pool.execute("SELECT COUNT(*) AS n FROM `user` WHERE role = 'ADMIN' AND trang_thai = 1");
    assert.equal(Number(n), 1);
  });
});
