import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adminOrderPath,
  adminOrdersPath,
  matchAdminOrders,
} from '../src/features/admin-orders/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';

test('matchAdminOrders recognizes list and detail routes and rejects counter creation and payment paths so they fall through to 404', () => {
  assert.deepEqual(matchAdminOrders(adminOrdersPath), { kind: 'list' });
  assert.deepEqual(matchAdminOrders(adminOrderPath(1)), { kind: 'detail', id: '1' });
  assert.deepEqual(matchAdminOrders('/quan-tri/don-hang/42'), { kind: 'detail', id: '42' });

  for (const unmapped of [
    '/quan-tri/don-hang/lap-don',
    '/quan-tri/don-hang/1/thanh-toan',
    '/quan-tri/don-hang/1/ket-qua',
    '/quan-tri/don-hang/1/extra',
    '/nhan-vien/don-hang',
    '/nhan-vien/don-hang/1',
  ]) {
    assert.equal(matchAdminOrders(unmapped), null, unmapped);
  }
});

test('loginDestination allows only ADMIN to return to valid Admin order paths and rejects disallowed subpaths', () => {
  for (const allowed of [`${adminOrdersPath}?page=2`, adminOrderPath(15)]) {
    assert.equal(loginDestination(allowed, 'ADMIN'), allowed);
    assert.equal(loginDestination(allowed, 'STAFF'), '/nhan-vien');
    assert.equal(loginDestination(allowed, 'CUSTOMER'), '/ho-so');
  }

  for (const invalidAdminOrderSubpath of ['/quan-tri/don-hang/lap-don', '/quan-tri/don-hang/1/thanh-toan']) {
    assert.equal(loginDestination(invalidAdminOrderSubpath, 'ADMIN'), '/quan-tri/tai-khoan');
    assert.equal(loginDestination(invalidAdminOrderSubpath, 'STAFF'), '/nhan-vien');
    assert.equal(loginDestination(invalidAdminOrderSubpath, 'CUSTOMER'), '/ho-so');
  }
});
