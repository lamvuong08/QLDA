import test from 'node:test';
import assert from 'node:assert/strict';
import { accountChanges, accountErrorMessage, createAdminAccountsApi } from '../src/features/admin/accounts.api.ts';
import { createAccountSubmission, formatAccountCode, selfAccessError, validateAccountEdit, validateNewAccount } from '../src/features/admin/accounts.ts';
import { ApiError, createApiClient } from '../src/services/apiClient.ts';

const baseUrl = 'https://spa.example.test/api';
const row = { user_id: 31, ho_ten: 'Lê Bình', email: 'binh@example.test', sdt: null, role: 'STAFF', trang_thai: 1 };
const account = { id: 31, fullName: row.ho_ten, email: row.email, phone: null, role: 'STAFF', active: true };
const newAccount = { fullName: ' Lê Bình ', email: ' Binh@Example.Test ', phone: '+84 911 222 333', password: 'temp12345', role: 'STAFF' };
const unfiltered = { search: '', role: 'all', status: 'all', page: 1 };
const response = (data, extras) => ({ success: true, data, message: 'Thành công', ...extras });
const errorResponse = code => ({ success: false, code, data: null, message: 'Server error details' });

function mockApi(...replies) {
  const calls = [];
  const request = createApiClient({ baseUrl, fetcher: async (url, options) => {
    const path = new URL(url).pathname;
    calls.push({ url: new URL(url), options, body: options.body ? JSON.parse(options.body) : undefined });
    if (path === '/api/auth/csrf') return Response.json(response({ csrf_token: 'test-csrf' }));
    const reply = replies.shift();
    if (!reply) throw new Error('Unexpected request');
    if (reply instanceof Error) throw reply;
    return Response.json(reply.body, { status: reply.status ?? 200 });
  } });
  return { api: createAdminAccountsApi(request), calls };
}

test('lists and maps safe account data and server pagination', async () => {
  const pagination = { page: 1, limit: 20, total: 21, total_pages: 2 };
  const { api, calls } = mockApi({
    body: response([{ ...row, avatar: null, password_hash: 'excluded' }, { ...row, user_id: 33, trang_thai: false }], { pagination }),
  });
  const result = await api.list(unfiltered);
  assert.deepEqual(result, { accounts: [account, { ...account, id: 33, active: false }], pagination });
  assert.equal(calls[0].url.pathname, '/api/admin/users');
  assert.deepEqual(Object.fromEntries(calls[0].url.searchParams), { page: '1', limit: '20' });
  assert.equal(calls[0].options.credentials, 'include');
  assert.equal(calls[0].options.headers['X-Auth-Mode'], 'cookie');
  assert.equal(formatAccountCode(account.id), 'U-31');
});

test('sends name and email searches, role, locked/active status and pagination to the server', async () => {
  const empty = { body: response([], { pagination: { page: 3, limit: 10, total: 0, total_pages: 0 } }) };
  const { api, calls } = mockApi(empty, empty);
  await api.list({ search: '  Lê Bình  ', role: 'STAFF', status: 'locked', page: 3, limit: 10 });
  await api.list({ ...unfiltered, search: 'binh+spa@example.test', status: 'active' });
  assert.deepEqual(Object.fromEntries(calls[0].url.searchParams), {
    page: '3', limit: '10', search: 'Lê Bình', role: 'STAFF', trang_thai: '0',
  });
  assert.deepEqual(Object.fromEntries(calls[1].url.searchParams), {
    page: '1', limit: '20', search: 'binh+spa@example.test', trang_thai: '1',
  });
});

test('loads account details by id and rejects malformed responses', async () => {
  const { api, calls } = mockApi({ body: response(row) }, { body: response({ ...row, user_id: 99 }) }, { body: response([]) });
  assert.deepEqual(await api.detail(31), account);
  assert.equal(calls[0].url.pathname, '/api/admin/users/31');
  await assert.rejects(api.detail(31), { code: 'INVALID_RESPONSE' });
  await assert.rejects(api.list(unfiltered), { code: 'INVALID_RESPONSE' });
});

test('validates required fields, optional phone, role and UTF-8 password policy', () => {
  assert.deepEqual(validateNewAccount({ ...newAccount, phone: '' }), {});
  assert.deepEqual(Object.keys(validateNewAccount({ fullName: '', email: '', phone: '', password: '', role: '' })).sort(),
    ['email', 'fullName', 'password', 'role']);
  assert.ok(validateNewAccount({ ...newAccount, phone: '0201234567' }).phone);
  assert.ok(validateNewAccount({ ...newAccount, email: 'a..b@example.test' }).email);
  assert.ok(validateNewAccount({ ...newAccount, password: '        ' }).password);
  assert.match(validateNewAccount({ ...newAccount, password: 'ệ'.repeat(30) }).password, /72 byte/);
  assert.deepEqual(validateAccountEdit({ fullName: 'A', phone: '', role: 'ADMIN' }), {});
  assert.ok(validateAccountEdit({ fullName: 'a'.repeat(101), phone: '123', role: 'OTHER' }).phone);
});

test('creates a normalized account with cookie/CSRF and surfaces duplicate email from the server', async () => {
  const { api, calls } = mockApi(
    { status: 201, body: response({ ...row, sdt: '0911222333' }) },
    { status: 409, body: errorResponse('DUPLICATE_EMAIL') },
  );
  assert.deepEqual(await api.create(newAccount), { ...account, phone: '0911222333' });
  assert.equal(calls[0].url.pathname, '/api/auth/csrf');
  assert.equal(calls[1].url.pathname, '/api/admin/users');
  assert.equal(calls[1].options.method, 'POST');
  assert.equal(calls[1].options.headers['X-CSRF-Token'], 'test-csrf');
  assert.deepEqual(calls[1].body, {
    ho_ten: 'Lê Bình', email: 'binh@example.test', sdt: '0911222333', password: 'temp12345', role: 'STAFF',
  });
  await assert.rejects(api.create({ ...newAccount, phone: '' }), error => {
    assert.match(accountErrorMessage(error), /Email đã được sử dụng/);
    return error.status === 409;
  });
  assert.equal(calls[3].body.sdt, null);
});

test('patches changed name, phone and role only, and sends lock/unlock as numeric status', async () => {
  const original = { ...account, phone: '0911222333' };
  const changes = accountChanges(original, { fullName: ' Bình Lê ', email: 'ignored@example.test', phone: '', role: 'ADMIN' });
  const updated = { ...row, ho_ten: 'Bình Lê', role: 'ADMIN' };
  const { api, calls } = mockApi(
    { body: response(updated) }, { body: response({ ...updated, trang_thai: 0 }) }, { body: response(updated) },
  );
  assert.deepEqual(accountChanges(original, { ...original, phone: '+84 911 222 333' }), {});
  assert.deepEqual(changes, { ho_ten: 'Bình Lê', sdt: null, role: 'ADMIN' });
  assert.deepEqual(await api.update(account.id, changes), { ...account, fullName: 'Bình Lê', role: 'ADMIN' });
  assert.equal((await api.update(account.id, { trang_thai: 0 })).active, false);
  assert.equal((await api.update(account.id, { trang_thai: 1 })).active, true);
  const writes = calls.filter(call => call.options.method === 'PATCH');
  assert.ok(writes.every(call => call.url.pathname === '/api/admin/users/31' && !('email' in call.body)));
  assert.deepEqual(writes.map(call => call.body), [changes, { trang_thai: 0 }, { trang_thai: 1 }]);
});

test('blocks self-demotion and self-lock using the current identity without inferring the last admin', () => {
  assert.match(selfAccessError(91, 91, { role: 'STAFF' }), /tự hạ quyền/);
  assert.match(selfAccessError(91, 91, { active: false }), /tự khóa/);
  assert.equal(selfAccessError(91, 91, { role: 'ADMIN', active: true }), undefined);
  assert.equal(selfAccessError(91, 31, { role: 'STAFF', active: false }), undefined);
});

test('maps HTTP, business and network failures to user-facing Vietnamese messages', async () => {
  const cases = [
    [400, 'VALIDATION_ERROR', /Dữ liệu không hợp lệ/],
    [401, 'UNAUTHORIZED', /Phiên đăng nhập/],
    [403, 'FORBIDDEN', /không có quyền/],
    [403, 'CSRF_MISMATCH', /Không xác minh/],
    [404, 'USER_NOT_FOUND', /không còn tồn tại/],
    [409, 'SELF_ACCESS_CHANGE', /tự hạ quyền/],
    [409, 'LAST_ADMIN', /ít nhất một/],
    [409, 'CONFLICT', /Dữ liệu đã thay đổi/],
    [429, 'RATE_LIMITED', /quá nhiều yêu cầu/i],
    [500, 'INTERNAL_ERROR', /Máy chủ gặp lỗi/],
  ];
  const { api } = mockApi(...cases.map(([status, code]) => ({ status, body: errorResponse(code) })), new TypeError('offline'));
  for (const [status, code, pattern] of cases) {
    await assert.rejects(api.detail(31), error => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, status);
      assert.equal(error.code, code);
      assert.match(accountErrorMessage(error), pattern);
      return true;
    });
  }
  await assert.rejects(api.detail(31), error => {
    assert.match(accountErrorMessage(error), /Không thể kết nối/);
    return error.code === 'NETWORK_ERROR';
  });
  const timeout = createAdminAccountsApi(createApiClient({
    baseUrl, timeoutMs: 5, fetcher: (_url, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }),
  }));
  await assert.rejects(timeout.detail(31), error => {
    assert.match(accountErrorMessage(error), /phản hồi quá lâu/);
    return error.code === 'TIMEOUT';
  });
});

test('a pending submission blocks duplicate requests and refreshes only after a successful write', async () => {
  const submission = createAccountSubmission();
  let complete;
  const write = new Promise(resolve => { complete = resolve; });
  let writes = 0;
  let refreshes = 0;
  let current = account;
  const success = updated => { current = updated; refreshes++; };
  const fail = error => assert.equal(error.code, 'LAST_ADMIN');
  const send = () => { writes++; return write; };

  const pending = submission.run(send, success, assert.fail);
  await submission.run(send, success, assert.fail);
  assert.equal(writes, 1);
  assert.equal(submission.isPending(), true);
  assert.equal(refreshes, 0);
  complete({ ...account, active: false });
  await pending;
  assert.equal(current.active, false);
  assert.equal(refreshes, 1);
  assert.equal(submission.isPending(), false);

  await submission.run(() => Promise.reject(new ApiError(409, 'LAST_ADMIN')), success, fail);
  assert.equal(current.active, false);
  assert.equal(refreshes, 1);
  assert.equal(submission.isPending(), false);
});
