import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';

// Chi kiem tra lop HTTP (xac thuc, phan quyen, validate) - khong can ket noi MySQL.
process.env.DB_NAME = 'test';
process.env.DB_USER = 'test';
process.env.JWT_SECRET = 'test-secret';

const { app } = await import('../src/app.js');

const tokenFor = (id, role) => jwt.sign({ sub: id, role }, 'test-secret');

describe('API /api/orders (lop HTTP)', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => server.close());

  async function call(method, path, { token, body } = {}) {
    const response = await fetch(`${baseUrl}/api/orders${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, json: await response.json() };
  }

  it('401 khi khong co token hoac token sai', async () => {
    assert.equal((await call('GET', '/my')).status, 401);
    assert.equal((await call('GET', '/my', { token: 'rac' })).status, 401);
  });

  it('403 khi sai vai tro', async () => {
    const customerToken = tokenFor(5, 'CUSTOMER');
    const staffToken = tokenFor(9, 'STAFF');

    assert.equal((await call('GET', '/', { token: customerToken })).status, 403);
    assert.equal(
      (await call('POST', '/1/confirm-payment', { token: customerToken, body: { phuong_thuc: 'CASH' } })).status,
      403,
    );
    assert.equal((await call('POST', '/', { token: staffToken, body: { dichvu_id: 1 } })).status, 403);
    assert.equal((await call('POST', '/packages', { token: staffToken, body: { goi_id: 1 } })).status, 403);
  });

  it('400 khi du lieu khong hop le, tra danh sach loi theo truong', async () => {
    const token = tokenFor(5, 'CUSTOMER');

    const noService = await call('POST', '/', { token, body: { goi_id: 'abc' } });
    assert.equal(noService.status, 400);
    assert.equal(noService.json.success, false);
    assert.deepEqual(noService.json.errors.map((e) => e.field).sort(), ['body.dichvu_id', 'body.goi_id']);

    const noPackage = await call('POST', '/packages', { token, body: {} });
    assert.equal(noPackage.status, 400);
    assert.deepEqual(noPackage.json.errors.map((e) => e.field), ['body.goi_id']);

    assert.equal((await call('GET', '/my?limit=1000', { token })).status, 400);
    assert.equal((await call('GET', '/my?trang_thai=XYZ', { token })).status, 400);
    assert.equal((await call('GET', '/abc', { token })).status, 400);
    assert.equal(
      (await call('POST', '/1/confirm-payment', { token: tokenFor(9, 'STAFF'), body: { phuong_thuc: 'VISA' } })).status,
      400,
    );
  });

  it('404 voi duong dan khong ton tai', async () => {
    const response = await fetch(`${baseUrl}/api/khong-co`);
    assert.equal(response.status, 404);
  });
});
