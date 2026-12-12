import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, validateProfile, validateLogin, validateRegister } from '../src/features/auth/validation.ts';
import { parseAccountUser } from '../src/features/auth/auth.api.ts';

const profile = { fullName: 'Nguyễn An', email: 'an@example.com', phone: '0900000000' };
const registration = { ...profile, password: 'demo12345', confirmPassword: 'demo12345' };

test('registration requires each field and matching passwords of at least eight characters', () => {
  assert.deepEqual(Object.keys(validateRegister({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' })), ['fullName', 'email', 'phone', 'password', 'confirmPassword']);
  assert.deepEqual(validateRegister(registration), {});
  assert.ok(validateRegister({ ...registration, password: 'short' }).password);
  assert.ok(validateRegister({ ...registration, confirmPassword: 'different' }).confirmPassword);
  assert.ok(validateRegister({ ...registration, password: '        ', confirmPassword: '        ' }).password);
});

test('login validates required credentials without imposing registration password rules', () => {
  assert.deepEqual(validateLogin({ email: ' an@example.com ', password: 'abc' }), {});
  assert.ok(validateLogin({ email: 'invalid@', password: 'abc' }).email);
  assert.ok(validateLogin({ email: 'an@example.com', password: '' }).password);
  assert.deepEqual(validateLogin({ email: 'an@example.com', password: ' ' }), {}); // Existing backend login contract preserves password bytes.
});

test('profile accepts local and +84 phone formats without changing the input object', () => {
  const values = { ...profile, phone: '+84 (900) 000-000' };
  assert.equal(normalizePhone(values.phone), '0900000000');
  assert.deepEqual(validateProfile(values), {});
  assert.equal(values.phone, '+84 (900) 000-000');
  for (const phone of ['123', '1900000000', '09000000000', '090abc0000']) assert.ok(validateProfile({ ...profile, phone }).phone);
  assert.ok(validateProfile({ ...profile, fullName: ' ' }).fullName);
});

test('authenticated user parser allowlists identity fields and excludes credentials', () => {
  const user = parseAccountUser({ user_id: 1, email: 'a@example.test', ho_ten: 'A', sdt: null, role: 'CUSTOMER', trang_thai: 1, password_hash: 'secret', access_token: 'secret', reset_token_hash: 'secret' });
  assert.deepEqual(user, { user_id: 1, email: 'a@example.test', ho_ten: 'A', sdt: null, role: 'CUSTOMER', trang_thai: 1, avatar: null });
});
test('invalid, unknown-role and locked user data cannot create an authenticated identity', () => {
  const user = { user_id: 1, email: 'a@example.test', ho_ten: 'A', sdt: null, role: 'CUSTOMER', trang_thai: 1 };
  for (const data of [null, {}, { ...user, role: 'SUPERADMIN' }, { ...user, trang_thai: 0 }, { ...user, user_id: 0 }, { ...user, sdt: 123 }]) assert.throws(() => parseAccountUser(data));
});
