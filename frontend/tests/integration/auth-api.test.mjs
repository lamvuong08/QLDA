import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../../backend/src/app.js';
import { memoryRepository, captureMailer, config } from '../../../backend/tests/helpers/memory.js';
import { createApiClient } from '../../src/services/apiClient.ts';
import { registerAccount, loginAccount, getCurrentUser, getWorkspace, logoutAccount } from '../../src/features/auth/auth.api.ts';
import { createAuthStore } from '../../src/features/auth/auth.session.ts';
import { canAccess, loginDestination } from '../../src/features/auth/authorization.ts';

// Exercise the unchanged backend handlers over HTTP. Only the test repository is
// in memory: no .env, MySQL connection, real account, or email is used.
async function setup(t) {
  const repository = memoryRepository();
  const server = createApp({ config, repository, mailer: captureMailer() }).listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  }));
  await once(server, 'listening');
  const cookies = new Map();
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  const request = createApiClient({ baseUrl, fetcher: async (url, init) => {
    assert.equal(init.credentials, 'include');
    assert.equal(init.headers['X-Auth-Mode'], 'cookie');
    assert.equal(init.headers.Authorization, undefined);
    // Node fetch has no browser cookie jar or automatic Origin header.
    const headers = { ...init.headers, Origin: config.corsOrigin };
    if (cookies.size) headers.Cookie = [...cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    const response = await fetch(url, { ...init, headers });
    for (const header of response.headers.getSetCookie()) {
      const pair = header.split(';')[0], index = pair.indexOf('=');
      const name = pair.slice(0, index), value = pair.slice(index + 1);
      if (!value) cookies.delete(name);
      else cookies.set(name, value);
      if (name === 'spa_access' && value) assert.match(header, /HttpOnly/i);
    }
    return response;
  } });
  const store = createAuthStore({
    me: () => getCurrentUser(request),
    login: values => loginAccount(values, request),
    logout: () => logoutAccount(request),
  });
  return { repository, request, store, cookies };
}

const values = {
  fullName: ' Khách kiểm thử ', email: ' CUSTOMER@EXAMPLE.TEST ', phone: '+84 (901) 234-567',
  password: ' Mật khẩu123! ', confirmPassword: ' Mật khẩu123! ',
};

test('FE registration, duplicate email, login, restore, role denial and logout match the real BE contract', async t => {
  const { request, repository, store, cookies } = await setup(t);
  await store.restore();assert.equal(store.getSnapshot().status, 'anonymous');
  const result = await registerAccount(values, request);
  assert.equal(result.user.role, 'CUSTOMER');assert.equal(result.user.sdt, '0901234567');
  assert.equal(store.getSnapshot().status, 'anonymous');
  assert.notEqual(repository.rows.get(result.user.user_id).password_hash, values.password);
  await assert.rejects(registerAccount(values, request), { status: 409, code: 'DUPLICATE_EMAIL' });
  await assert.rejects(store.login({ email: values.email, password: 'wrong-password' }), { status: 401 });
  assert.equal(store.getSnapshot().status, 'anonymous');
  assert.equal(cookies.has('spa_access'), false);
  const user = await store.login(values);
  assert.equal(user.email, 'customer@example.test');assert.equal(user.ho_ten, 'Khách kiểm thử');
  assert.equal(loginDestination(null, user.role), '/ho-so');
  assert.equal('access_token' in user, false);assert.equal('password_hash' in user, false);
  assert.equal(cookies.has('spa_access'), true);
  await store.restore();assert.equal(store.getSnapshot().user.user_id, user.user_id);
  for (const role of ['STAFF', 'ADMIN']) await assert.rejects(getWorkspace(role, request), { status: 403 });
  await store.logout();assert.equal(store.getSnapshot().status, 'anonymous');
  assert.equal(cookies.size, 0);
  await assert.rejects(getCurrentUser(request), { status: 401 });
});

for (const role of ['STAFF', 'ADMIN']) test(`FE uses server authorization for ${role} and follows role changes and account locks`, async t => {
  const { request, repository, store } = await setup(t);
  const { user } = await registerAccount({ ...values, email: `${role.toLowerCase()}@example.test` }, request);
  // Provision test roles only in this isolated memory repository. The public
  // registration endpoint must always create a CUSTOMER.
  const row = repository.rows.get(user.user_id);assert.equal(row.role, 'CUSTOMER');row.role = role;
  await store.login({ email: row.email, password: values.password });
  assert.equal(loginDestination(null, store.getSnapshot().user.role), role === 'STAFF' ? '/nhan-vien' : '/quan-tri/tai-khoan');
  assert.equal((await getWorkspace(role, request)).role, role);
  const other = role === 'STAFF' ? 'ADMIN' : 'STAFF';
  await assert.rejects(getWorkspace(other, request), { status: 403 });
  row.role = other;
  await assert.rejects(getWorkspace(role, request), { status: 403 });
  await store.restore({ background: true });
  assert.equal(store.getSnapshot().user.role, other);
  assert.equal(canAccess(store.getSnapshot().user.role, [role]), false);
  assert.equal((await getWorkspace(other, request)).role, other);
  row.trang_thai = 0;
  await store.restore({ background: true });assert.equal(store.getSnapshot().status, 'anonymous');
  await assert.rejects(store.login({ email: row.email, password: values.password }), { status: 401 });
});
