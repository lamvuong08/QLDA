import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccount, filterAccounts, formatAccountCode, updateAccess, updateAccount, validateAccessChange, validateAccountEdit, validateNewAccount } from '../src/features/admin/accounts.ts';
import { demoAccounts, demoAdminId } from '../src/features/admin/data.ts';

const ids = list => list.map(account => account.id);
const newAccount = { fullName: 'Lê Bình', email: 'binh@example.com', phone: '0911222333', password: 'temp12345', role: 'STAFF' };

test('account codes follow the A11 U-01 format', () => {
  assert.equal(formatAccountCode(1), 'U-01');
  assert.equal(formatAccountCode(12), 'U-12');
});

test('search matches name or email, ignores case and Vietnamese marks, and combines with role', () => {
  assert.deepEqual(ids(filterAccounts(demoAccounts, '', 'all')), [1, 2, 3, 4, 5]);
  assert.deepEqual(ids(filterAccounts(demoAccounts, '  NGUYEN an ', 'all')), [1]);
  assert.deepEqual(ids(filterAccounts(demoAccounts, 'STAFF@', 'all')), [2]);
  assert.deepEqual(ids(filterAccounts(demoAccounts, 'mẫu', 'ADMIN')), [3]);
  assert.deepEqual(filterAccounts(demoAccounts, 'an@example.com', 'STAFF'), []);
});

test('status combines with search and role and supports an empty list', () => {
  assert.deepEqual(ids(filterAccounts(demoAccounts, '', 'all', 'active')), [1, 2, 3]);
  assert.deepEqual(ids(filterAccounts(demoAccounts, 'TRAN', 'STAFF', 'locked')), [4]);
  assert.deepEqual(filterAccounts(demoAccounts, 'TRAN', 'STAFF', 'active'), []);
  assert.deepEqual(filterAccounts([], '', 'all', 'locked'), []);
});

test('new accounts need valid fields, a unique email, a valid role and an 8-72 byte password', () => {
  assert.deepEqual(validateNewAccount(newAccount, demoAccounts), {});
  assert.deepEqual(Object.keys(validateNewAccount({ fullName: '', email: '', phone: '', password: '', role: 'CUSTOMER' }, demoAccounts)), ['fullName', 'email', 'phone', 'password']);
  assert.match(validateNewAccount({ ...newAccount, email: ' AN@example.com ' }, demoAccounts).email, /đã được dùng/);
  assert.ok(validateNewAccount({ ...newAccount, fullName: 'a'.repeat(101) }, demoAccounts).fullName);
  assert.ok(validateNewAccount({ ...newAccount, password: 'short' }, demoAccounts).password);
  assert.match(validateNewAccount({ ...newAccount, password: 'ệ'.repeat(30) }, demoAccounts).password, /72 byte/);
  assert.ok(validateNewAccount({ ...newAccount, role: 'OWNER' }, demoAccounts).role);
});

test('creating an account normalizes data, starts active and never keeps the password', () => {
  const { accounts, account } = createAccount(demoAccounts, { ...newAccount, email: ' Binh@Example.com ', phone: '+84 911 222 333' });
  assert.deepEqual(account, { id: 6, fullName: 'Lê Bình', email: 'binh@example.com', phone: '0911222333', role: 'STAFF', active: true });
  assert.equal('password' in account, false);
  assert.equal(accounts.length, 6);
  assert.equal(demoAccounts.length, 5);
});

test('editing validates name and email, permits an unchanged own email and preserves phone and status', () => {
  const account = demoAccounts[3];
  const edit = { fullName: ' Hà Trần ', email: ' HA@example.com ', role: 'CUSTOMER' };
  assert.deepEqual(validateAccountEdit(demoAccounts, demoAdminId, account, edit), { fields: {}, message: undefined });
  const { fields } = validateAccountEdit(demoAccounts, demoAdminId, account, { ...edit, fullName: '', email: ' ADMIN@example.com ' });
  assert.match(fields.fullName, /họ tên/);
  assert.match(fields.email, /đã được dùng/);
  assert.match(validateAccountEdit(demoAccounts, demoAdminId, account, { ...edit, email: 'invalid' }).fields.email, /hợp lệ/);
  const updated = updateAccount(demoAccounts, account.id, edit);
  assert.deepEqual(updated[3], { ...account, fullName: 'Hà Trần', role: 'CUSTOMER' });
  assert.equal(demoAccounts[3], account);
});

test('editing allows profile changes for the current admin but rejects self-demotion and no-op edits', () => {
  const admin = demoAccounts[2];
  assert.match(validateAccountEdit(demoAccounts, demoAdminId, admin, admin).message, /Chưa có thay đổi/);
  assert.equal(validateAccountEdit(demoAccounts, demoAdminId, admin, { ...admin, fullName: 'Quản trị An Mộc' }).message, undefined);
  assert.match(validateAccountEdit(demoAccounts, demoAdminId, admin, { ...admin, role: 'STAFF' }).message, /tự hạ quyền/);
});

test('admins can change role and lock other accounts without mutating the source list', () => {
  assert.equal(validateAccessChange(demoAccounts, demoAdminId, 1, { role: 'STAFF', active: false }), undefined);
  const updated = updateAccess(demoAccounts, 1, { role: 'STAFF', active: false });
  assert.deepEqual(updated[0], { ...demoAccounts[0], role: 'STAFF', active: false });
  assert.equal(demoAccounts[0].role, 'CUSTOMER');
});

test('access changes reject no-ops, unknown accounts and self-lockout', () => {
  assert.match(validateAccessChange(demoAccounts, demoAdminId, 1, { role: 'CUSTOMER', active: true }), /Chưa có thay đổi/);
  assert.match(validateAccessChange(demoAccounts, demoAdminId, 99, { role: 'STAFF', active: true }), /Không tìm thấy/);
  assert.match(validateAccessChange(demoAccounts, demoAdminId, demoAdminId, { role: 'STAFF', active: true }), /tự hạ quyền/);
  assert.match(validateAccessChange(demoAccounts, demoAdminId, demoAdminId, { role: 'ADMIN', active: false }), /tự khóa/);
});

test('the last active admin cannot be demoted or locked', () => {
  const twoAdmins = updateAccess(demoAccounts, 2, { role: 'ADMIN', active: true });
  assert.equal(validateAccessChange(twoAdmins, demoAdminId, 2, { role: 'STAFF', active: true }), undefined);
  const lockedSelf = updateAccess(demoAccounts, demoAdminId, { role: 'ADMIN', active: false });
  const onlyOther = updateAccess(lockedSelf, 2, { role: 'ADMIN', active: true });
  assert.match(validateAccessChange(onlyOther, demoAdminId, 2, { role: 'ADMIN', active: false }), /ít nhất một tài khoản quản trị/);
  assert.match(validateAccountEdit(onlyOther, demoAdminId, onlyOther[1], { ...onlyOther[1], role: 'STAFF' }).message, /ít nhất một tài khoản quản trị/);
  assert.equal(validateAccessChange(onlyOther, demoAdminId, 4, { role: 'STAFF', active: true }), undefined);
  assert.equal(updateAccess(onlyOther, 4, { role: 'STAFF', active: true })[3].active, true);
});
