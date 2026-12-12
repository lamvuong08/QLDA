import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { loadTestConfig, assertTestDatabase, setupTestDatabase } from '../../scripts/test-database.js';
import { createPool } from '../../src/config/database.js';
import { createApp } from '../../src/app.js';
import { createMailer } from '../../src/services/mail.service.js';
import { createUserRepository } from '../../src/modules/auth/user.repository.js';
import { comparePassword } from '../../src/utils/password.js';
import { authorize } from '../../src/middlewares/authorize.js';
import { startSmtp, tokenFromMessage } from '../helpers/smtp.js';

describe('MySQL V3 integration + real loopback SMTP transport', { concurrency: false }, () => {
  let config, pool, smtp, mailer, api, repository;
  const prefix = `qlda28-it-${randomBytes(6).toString('hex')}-`;
  let index = 0;
  const nextData = () => ({ email: `${prefix}${++index}@example.test`, ho_ten: 'Integration Fixture', password: 'IntegrationPassword123!', sdt: '0901234567' });
  async function register() {
    const data = nextData(); const r = await api.post('/api/auth/register').send(data).expect(201);
    const l = await api.post('/api/auth/login').send({ email: data.email, password: data.password }).expect(200);
    return { data, id: r.body.data.user_id, header: `Bearer ${l.body.data.access_token}` };
  }
  async function forgot(email) {
    await api.post('/api/auth/forgot-password').send({ email }).expect(200);
    return tokenFromMessage(smtp.messages.at(-1));
  }
  before(async () => {
    config = loadTestConfig(); await setupTestDatabase(config);
    pool = createPool(config); repository = createUserRepository(pool);
    smtp = await startSmtp();
    mailer = createMailer({ ...config, mailMode: 'smtp', smtp: { host: '127.0.0.1', port: smtp.port, from: 'spa@example.test' } });
    api = request(createApp({ config: { ...config, rateLimits: { register: 100, login: 100, forgot: 100, reset: 100, change: 100 } }, pool, mailer, testRoutes(app, authenticate) {
      app.get('/test/admin', authenticate, authorize('ADMIN'), (_req, res) => res.json({ ok: true }));
    } }));
  });
  after(async () => {
    if (pool) {
      try {
        assertTestDatabase(config);
        const [[active]] = await pool.execute('SELECT DATABASE() AS name'); assert.equal(active.name, config.db.database);
        // Only rows from this suite's unpredictable namespace, no TRUNCATE, no disabled FKs.
        await pool.execute('DELETE h FROM hoso h JOIN `user` u ON h.user_id = u.user_id WHERE u.email LIKE ?', [`${prefix}%@example.test`]);
        await pool.execute('DELETE FROM `user` WHERE email LIKE ?', [`${prefix}%@example.test`]);
      } finally { await pool.end(); }
    }
    mailer?.close(); if (smtp) await smtp.close();
  });
  it('creates all 14 official tables inside the isolated test schema', async () => {
    const [[row]] = await pool.execute('SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = ?', [config.db.database]); assert.equal(row.n, 14);
  });
  it('register persists a bcrypt hash, default role/status and safe response', async () => {
    const { data, id } = await register(); const user = await repository.findById(id);
    assert.equal(user.role, 'CUSTOMER'); assert.equal(user.trang_thai, 1); assert.notEqual(user.password_hash, data.password); assert.equal(await comparePassword(data.password, user.password_hash), true);
  });
  it('QLDA-12 normalizes +84 in MySQL and verifies bcrypt without trimming', async () => {
    for (const password of ['ắ'.repeat(24), ' Mật khẩu123! ', 'a'.repeat(72)]) {
      const data = { ...nextData(), sdt: '+84 (901) 234-567', password };
      const r = await api.post('/api/auth/register').send(data).expect(201);
      const user = await repository.findById(r.body.data.user_id);
      assert.equal(user.sdt, '0901234567'); assert.equal(user.role, 'CUSTOMER'); assert.equal(user.trang_thai, 1);
      assert.equal(await comparePassword(password, user.password_hash), true);
      assert.equal(await comparePassword('wrong', user.password_hash), false);
      assert.equal(JSON.stringify(r.body).includes('password_hash'), false);
    }
  });
  it('QLDA-12 invalid registration does not insert a MySQL row', async () => {
    const data = nextData();
    for (const body of [{ ...data, sdt: undefined }, { ...data, sdt: '0201234567' }, { ...data, password: '        ' }, { ...data, password: 'ắ'.repeat(25) }, { ...data, role: 'ADMIN' }]) await api.post('/api/auth/register').send(body).expect(400);
    const [[row]] = await pool.execute('SELECT COUNT(*) AS n FROM `user` WHERE email = ?', [data.email]); assert.equal(row.n, 0);
  });
  it('concurrent registration is protected by MySQL UNIQUE', async () => {
    const data = nextData(); const rs = await Promise.all([api.post('/api/auth/register').send(data), api.post('/api/auth/register').send(data)]);
    assert.deepEqual(rs.map(r => r.status).sort(), [201, 409]);
    const [[row]] = await pool.execute('SELECT COUNT(*) AS n FROM `user` WHERE email = ?', [data.email]); assert.equal(row.n, 1);
  });
  it('login returns generic failures for unknown/wrong/locked accounts', async () => {
    const f = await register();
    const wrong = await api.post('/api/auth/login').send({ email: f.data.email, password: 'wrong' }).expect(401);
    const missing = await api.post('/api/auth/login').send({ email: nextData().email, password: 'wrong' }).expect(401); assert.deepEqual(wrong.body, missing.body);
    await pool.execute('UPDATE `user` SET trang_thai = 0 WHERE user_id = ?', [f.id]);
    await api.post('/api/auth/login').send({ email: f.data.email, password: f.data.password }).expect(401);
  });
  it('profile can be absent, creates once, updates two tables and clears nullable values', async () => {
    const f = await register(); assert.equal((await api.get('/api/users/me').set('Authorization', f.header).expect(200)).body.data.hoso, null);
    const r = await api.patch('/api/users/me').set('Authorization', f.header).send({ ho_ten: 'Changed', ngay_sinh: '2000-02-29', gioi_tinh: 'NU', dia_chi: 'Test Address' }).expect(200);
    assert.equal(r.body.data.ho_ten, 'Changed'); assert.equal(r.body.data.hoso.ngay_sinh, '2000-02-29');
    await api.patch('/api/users/me').set('Authorization', f.header).send({ dia_chi: null }).expect(200);
    const [[row]] = await pool.execute('SELECT COUNT(*) AS n FROM hoso WHERE user_id = ?', [f.id]); assert.equal(row.n, 1);
    assert.equal((await repository.getProfile(f.id)).dia_chi, null);
  });
  it('profile transaction rolls back account changes if profile SQL fails', async () => {
    const f = await register(); await assert.rejects(repository.updateProfile(f.id, { ho_ten: 'Must rollback', gioi_tinh: 'INVALID_ENUM' }));
    assert.equal((await repository.findById(f.id)).ho_ten, f.data.ho_ten); assert.equal(await repository.getProfile(f.id), null);
  });
  it('profile ownership and mass assignment cannot be overridden', async () => {
    const a = await register(), b = await register();
    for (const data of [{ user_id: b.id }, { role: 'ADMIN' }, { trang_thai: 0 }, { reset_token_hash: 'evil' }]) await api.patch('/api/users/me').set('Authorization', a.header).send(data).expect(400);
    assert.equal((await repository.findById(b.id)).ho_ten, b.data.ho_ten);
    assert.equal((await api.get(`/api/users/me?user_id=${b.id}`).set('Authorization', a.header).expect(200)).body.data.user_id, a.id);
  });
  it('parameterized SQL stores injection-looking text literally', async () => {
    const f = await register(), text = "Test', role='ADMIN' --";
    await api.patch('/api/users/me').set('Authorization', f.header).send({ ho_ten: text }).expect(200);
    const user = await repository.findById(f.id); assert.equal(user.ho_ten, text); assert.equal(user.role, 'CUSTOMER');
  });
  it('live DB role/status override JWT claims', async () => {
    const f = await register(); await api.get('/test/admin').set('Authorization', f.header).expect(403);
    await pool.execute("UPDATE `user` SET role = 'STAFF' WHERE user_id = ?", [f.id]); await api.get('/test/admin').set('Authorization', f.header).expect(403);
    await pool.execute("UPDATE `user` SET role = 'ADMIN' WHERE user_id = ?", [f.id]); await api.get('/test/admin').set('Authorization', f.header).expect(200);
    await pool.execute('UPDATE `user` SET trang_thai = 0 WHERE user_id = ?', [f.id]); await api.get('/api/users/me').set('Authorization', f.header).expect(401);
  });
  it('SMTP delivers reset link; response is uniform and token stored only hashed', async () => {
    const f = await register(); const known = await api.post('/api/auth/forgot-password').send({ email: f.data.email }).expect(200);
    const unknown = await api.post('/api/auth/forgot-password').send({ email: nextData().email }).expect(200); assert.deepEqual(known.body, unknown.body);
    const token = tokenFromMessage(smtp.messages.at(-1)), user = await repository.findById(f.id);
    assert.notEqual(user.reset_token_hash, token); assert.ok(user.reset_token_expires_at); assert.equal(JSON.stringify(known.body).includes(token), false);
  });
  it('reset changes password, clears token, rejects replay/old password', async () => {
    const f = await register(), token = await forgot(f.data.email);
    await api.post('/api/auth/reset-password').send({ token, password: 'ResetPassword123!' }).expect(200);
    await api.post('/api/auth/reset-password').send({ token, password: 'ResetPassword123!' }).expect(400);
    await api.post('/api/auth/login').send({ email: f.data.email, password: f.data.password }).expect(401);
    await api.post('/api/auth/login').send({ email: f.data.email, password: 'ResetPassword123!' }).expect(200);
    assert.equal((await repository.findById(f.id)).reset_token_hash, null);
  });
  it('expired/invalid/locked reset tokens are rejected', async () => {
    const f = await register(); let token = await forgot(f.data.email);
    await pool.execute('UPDATE `user` SET reset_token_expires_at = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE user_id = ?', [f.id]);
    await api.post('/api/auth/reset-password').send({ token, password: f.data.password }).expect(400);
    await api.post('/api/auth/reset-password').send({ token: '0'.repeat(64), password: f.data.password }).expect(400);
    token = await forgot(f.data.email); await pool.execute('UPDATE `user` SET trang_thai = 0 WHERE user_id = ?', [f.id]);
    await api.post('/api/auth/reset-password').send({ token, password: f.data.password }).expect(400);
  });
  it('concurrent reset consumes token exactly once in MySQL', async () => {
    const f = await register(), token = await forgot(f.data.email);
    const rs = await Promise.all(['ResetPassword123!', 'DifferentPassword123!'].map(password => api.post('/api/auth/reset-password').send({ token, password })));
    assert.deepEqual(rs.map(r => r.status).sort(), [200, 400]);
  });
  it('change password rejects wrong current password and clears outstanding reset', async () => {
    const f = await register(), token = await forgot(f.data.email);
    await api.patch('/api/users/me/password').set('Authorization', f.header).send({ current_password: 'wrong', new_password: 'ChangedPassword123!' }).expect(401);
    await api.patch('/api/users/me/password').set('Authorization', f.header).send({ current_password: f.data.password, new_password: 'ChangedPassword123!' }).expect(200);
    await api.post('/api/auth/reset-password').send({ token, password: 'ResetPassword123!' }).expect(400);
    await api.post('/api/auth/login').send({ email: f.data.email, password: 'ChangedPassword123!' }).expect(200);
  });
});
