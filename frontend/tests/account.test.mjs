import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, validateProfile, validateLogin, validateRegister } from '../src/features/auth/validation.ts';
import { demoSessionKey, readDemoProfile, writeDemoProfile } from '../src/features/auth/demoSession.ts';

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
  assert.ok(validateLogin({ email: 'an@example.com', password: ' ' }).password);
});

test('profile accepts local and +84 phone formats without changing the input object', () => {
  const values = { ...profile, phone: '+84 (900) 000-000' };
  assert.equal(normalizePhone(values.phone), '0900000000');
  assert.deepEqual(validateProfile(values), {});
  assert.equal(values.phone, '+84 (900) 000-000');
  for (const phone of ['123', '1900000000', '09000000000', '090abc0000']) assert.ok(validateProfile({ ...profile, phone }).phone);
  assert.ok(validateProfile({ ...profile, fullName: ' ' }).fullName);
});

function memoryStorage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
}

test('demo storage persists only the explicit profile fields, never credentials or roles', () => {
  const storage = memoryStorage();
  writeDemoProfile(storage, { ...profile, password: 'never-save', confirmPassword: 'never-save', token: 'secret', role: 'admin' });
  assert.deepEqual(JSON.parse(storage.getItem(demoSessionKey)), { mode: 'demo', profile });
  assert.deepEqual(readDemoProfile(storage), profile);
  storage.removeItem(demoSessionKey);
  assert.equal(readDemoProfile(storage), null);
});

test('invalid or unavailable demo storage does not produce a profile', () => {
  const storage = memoryStorage();
  for (const raw of ['broken json', 'null', '{}', JSON.stringify({ mode: 'real', profile }), JSON.stringify({ mode: 'demo', profile: { ...profile, phone: null } })]) {
    storage.setItem(demoSessionKey, raw);
    assert.equal(readDemoProfile(storage), null);
  }
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(readDemoProfile(blocked), null);
  assert.throws(() => writeDemoProfile(blocked, profile), /blocked/);
});
