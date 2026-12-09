import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';

// Chi kiem tra lop HTTP (xac thuc, phan quyen, validate) - khong can ket noi MySQL.
process.env.DB_NAME = 'test';
process.env.DB_USER = 'test';
process.env.JWT_SECRET = 'test-secret';

const { app } = await import('../src/app.js');

const tokenFor = (id, role) => jwt.sign({ sub: id, role }, 'test-secret');

describe('API /api/payments (lop HTTP)', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => server.close());

  async function call(method, path, { token } = {}) {
    const response = await fetch(`${baseUrl}/api/payments${path}`, {
      method,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return { status: response.status, json: await response.json() };
  }

  it('401 khi khong co token', async () => {
    assert.equal((await call('GET', '/')).status, 401);
    assert.equal((await call('GET', '/my')).status, 401);
    assert.equal((await call('GET', '/1')).status, 401);
  });

  it('403 khi sai vai tro', async () => {
    assert.equal((await call('GET', '/', { token: tokenFor(5, 'CUSTOMER') })).status, 403);
    assert.equal((await call('GET', '/my', { token: tokenFor(9, 'STAFF') })).status, 403);
  });

  it('khong co API thanh toan online: khach khong tao duoc giao dich', async () => {
    const response = await call('POST', '/', { token: tokenFor(5, 'CUSTOMER') });
    assert.equal(response.status, 404);
  });

  it('400 khi tham so khong hop le', async () => {
    const staffToken = tokenFor(9, 'STAFF');
    const customerToken = tokenFor(5, 'CUSTOMER');

    const badMethod = await call('GET', '/?phuong_thuc=VISA', { token: staffToken });
    assert.equal(badMethod.status, 400);
    assert.deepEqual(badMethod.json.errors.map((e) => e.field), ['query.phuong_thuc']);

    assert.equal((await call('GET', '/?tu_ngay=08-12-2026', { token: staffToken })).status, 400);
    assert.equal((await call('GET', '/?limit=1000', { token: staffToken })).status, 400);
    assert.equal((await call('GET', '/?nhanvien_id=abc', { token: staffToken })).status, 400);
    // ma_thanh_toan / ma_don_hang la VARCHAR(50)
    assert.equal((await call('GET', `/?ma=${'X'.repeat(51)}`, { token: staffToken })).status, 400);
    assert.equal((await call('GET', '/my?page=0', { token: customerToken })).status, 400);
    assert.equal((await call('GET', '/abc', { token: customerToken })).status, 400);
  });
});
