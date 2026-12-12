// QLDA-89 unit tests: validation, SQL builder and admin business rules (no MySQL).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAccountSchema, updateAccountSchema, parseListQuery, parseUserId } from '../../src/modules/admin/admin.validation.js';
import { buildListQuery } from '../../src/modules/admin/admin.repository.js';
import { createAdminService } from '../../src/modules/admin/admin.service.js';
import { memoryAdminRepository } from '../helpers/admin-memory.js';

const base = { email: ' Staff@Example.Test ', password: 'StaffPassword123!', ho_ten: 'Nhân viên A', sdt: '+84 901 234 567', role: 'STAFF' };
function seed() {
  const rows = new Map([
    [1, { user_id: 1, email: 'admin@example.test', ho_ten: 'Quản trị', sdt: null, role: 'ADMIN', trang_thai: 1, password_hash: 'h' }],
    [2, { user_id: 2, email: 'khach@example.test', ho_ten: 'Nguyễn Thị Hoa', sdt: '0901111111', role: 'CUSTOMER', trang_thai: 1, password_hash: 'h', reset_token_hash: 'x', reset_token_expires_at: 1 }],
  ]);
  const repository = memoryAdminRepository(rows);
  return { rows, service: createAdminService({ repository, hash: async v => `hashed:${v}` }) };
}
const rejects = (promise, status, code) => assert.rejects(promise, e => e.status === status && e.code === code);

test('create schema normalizes email/phone and rejects unsafe fields', () => {
  const ok = createAccountSchema.parse(base);
  assert.equal(ok.email, 'staff@example.test'); assert.equal(ok.sdt, '0901234567');
  assert.equal(createAccountSchema.parse({ ...base, sdt: undefined }).sdt, undefined);
  for (const body of [{ ...base, role: 'ROOT' }, { ...base, role: undefined }, { ...base, password: 'short' }, { ...base, password: '         ' },
    { ...base, password: 'ắ'.repeat(25) }, { ...base, sdt: '0201234567' }, { ...base, email: "' OR 1=1 --" }, { ...base, trang_thai: 0 }, { ...base, password_hash: 'x' }]) {
    assert.equal(createAccountSchema.safeParse(body).success, false, JSON.stringify(body));
  }
});
test('update schema allows only name/phone/role/status and needs one field', () => {
  assert.deepEqual(updateAccountSchema.parse({ role: 'ADMIN', trang_thai: 0 }), { role: 'ADMIN', trang_thai: 0 });
  assert.equal(updateAccountSchema.parse({ sdt: null }).sdt, null);
  for (const body of [{}, { trang_thai: 2 }, { trang_thai: '0' }, { email: 'a@b.test' }, { password: 'NewPassword123!' }, { role: 'admin' }]) {
    assert.equal(updateAccountSchema.safeParse(body).success, false, JSON.stringify(body));
  }
});
test('list query parsing and parameterized SQL', () => {
  assert.deepEqual(parseListQuery({}), { page: 1, limit: 20 });
  assert.deepEqual(parseListQuery({ search: '  Hoa   Nguyen ', role: 'STAFF', trang_thai: '0', page: '2', limit: '5' }), { search: 'Hoa Nguyen', role: 'STAFF', trang_thai: 0, page: 2, limit: 5 });
  for (const q of [{ limit: '101' }, { page: '0' }, { role: 'ROOT' }, { trang_thai: '2' }, { sort: 'email' }, { search: 'x'.repeat(101) }]) assert.throws(() => parseListQuery(q), { status: 400 });
  for (const id of ['0', '-1', 'abc', '1.5', '2147483648']) assert.throws(() => parseUserId(id), { status: 400 });
  const sql = buildListQuery({ search: '50%_off!', role: 'STAFF', trang_thai: 1 });
  assert.match(sql.list, /WHERE \(ho_ten LIKE \? ESCAPE '!' OR email LIKE \? ESCAPE '!' OR sdt LIKE \? ESCAPE '!'\) AND role = \? AND trang_thai = \? ORDER BY user_id ASC LIMIT \? OFFSET \?$/);
  assert.deepEqual(sql.values, ['%50!%!_off!!%', '%50!%!_off!!%', '%50!%!_off!!%', 'STAFF', 1]);
  assert.equal(sql.list.includes('password_hash'), false);
  assert.equal(buildListQuery({}).count, 'SELECT COUNT(*) AS total FROM `user` ');
});
test('service creates accounts with hashed password and rejects duplicate email', async () => {
  const { rows, service } = seed();
  const user = await service.create(createAccountSchema.parse(base));
  assert.equal(user.role, 'STAFF'); assert.equal(user.trang_thai, 1); assert.equal(user.password_hash, undefined);
  assert.equal(rows.get(user.user_id).password_hash, 'hashed:StaffPassword123!');
  await rejects(service.create(createAccountSchema.parse(base)), 409, 'DUPLICATE_EMAIL');
});
test('service list/detail: diacritic-insensitive search, filters, pagination, 404', async () => {
  const { service } = seed();
  assert.deepEqual((await service.list({ search: 'nguyen thi' })).data.map(u => u.user_id), [2]);
  assert.deepEqual((await service.list({ role: 'ADMIN' })).data.map(u => u.user_id), [1]);
  assert.deepEqual((await service.list({ limit: '1', page: '2' })).pagination, { page: 2, limit: 1, total: 2, total_pages: 2 });
  await rejects(service.detail('99'), 404, 'USER_NOT_FOUND');
});
test('service update: role/status changes, lock clears reset token, self and last-admin protection', async () => {
  const { rows, service } = seed();
  await rejects(service.update(1, '1', { trang_thai: 0 }), 409, 'SELF_ACCESS_CHANGE');
  await rejects(service.update(1, '1', { role: 'STAFF' }), 409, 'SELF_ACCESS_CHANGE');
  assert.equal((await service.update(1, '1', { ho_ten: 'Tên mới', role: 'ADMIN', trang_thai: 1 })).ho_ten, 'Tên mới');
  // Another admin (id 2) tries to demote the only active admin (id 1).
  rows.get(2).role = 'STAFF';
  await rejects(service.update(2, '1', { role: 'STAFF' }), 409, 'LAST_ADMIN');
  await rejects(service.update(1, '99', { trang_thai: 0 }), 404, 'USER_NOT_FOUND');
  const locked = await service.update(1, '2', { trang_thai: 0 });
  assert.equal(locked.trang_thai, 0); assert.equal(rows.get(2).reset_token_hash, null);
  assert.equal((await service.update(1, '2', { role: 'ADMIN', trang_thai: 1 })).role, 'ADMIN');
  // With two active admins, admin 2 may now demote admin 1.
  assert.equal((await service.update(2, '1', { role: 'STAFF' })).role, 'STAFF');
});
