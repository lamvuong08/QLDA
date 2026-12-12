import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRegister, validateProfile } from '../src/features/auth/validation.ts';
import { registerAccount } from '../src/features/auth/auth.api.ts';
import { createRegistrationSubmission, registrationFailure } from '../src/features/auth/registration.ts';
import { createApiClient, ApiError } from '../src/services/apiClient.ts';
const values = { fullName: ' Nguyễn An ', email: ' TEST@EXAMPLE.TEST ', phone: '+84 (901) 234-567', password: ' Mật khẩu123! ', confirmPassword: ' Mật khẩu123! ' };
const user = { user_id: 1, email: 'test@example.test', ho_ten: 'Nguyễn An', sdt: '0901234567', role: 'CUSTOMER', trang_thai: 1 };
const registered = { user, message: 'Đăng ký thành công' };
const payload = v => ({ ...v, confirmPassword: v.password });
test('valid registration supports normalization without mutating input', () => {
  const before = { ...values }; assert.deepEqual(validateRegister(values), {}); assert.deepEqual(values, before);
});
test('registration requires all five fields and rejects invalid name/email lengths', () => {
  for (const key of Object.keys(values)) assert.ok(validateRegister({ ...values, [key]: '' })[key], key);
  for (const email of ['bad', '.test@example.com', 'a..b@example.com', 'a@b.c', 'a'.repeat(250) + '@example.test']) assert.ok(validateRegister({ ...values, email }).email);
  assert.ok(validateRegister({ ...values, fullName: 'a'.repeat(101) }).fullName);
  assert.deepEqual(validateRegister({ ...values, fullName: 'A' }), {});
});
test('registration accepts agreed mobile prefix groups, local and +84, rejects malformed numbers', () => {
  for (const phone of ['0301234567','0501234567','0701234567','0801234567','0901234567','+84901234567','+84 (901) 234-567']) assert.equal(validateRegister({ ...values, phone }).phone, undefined, phone);
  for (const phone of ['0201234567','0601234567','0123456789','+840901234567','090123456','09012345678','090abc4567','++84901234567','090/1234567']) assert.ok(validateRegister({ ...values, phone }).phone, phone);
});
for (const [label, password, valid] of [
  ['minimum eight Unicode code points', '😀'.repeat(7), false], ['eight code points', '😀'.repeat(8), true],
  ['ASCII 72 bytes', 'a'.repeat(72), true], ['ASCII 73 bytes', 'a'.repeat(73), false],
  ['Vietnamese exactly 72 bytes', 'ắ'.repeat(24), true], ['Vietnamese 75 bytes', 'ắ'.repeat(25), false],
  ['Unicode', 'MậtKhẩu123!', true], ['whitespace only', '        ', false],
  ['internal and edge whitespace preserved', '  Mật khẩu123!  ', true], ['short', '1234567', false],
]) test('password: ' + label, () => assert.equal(Boolean(validateRegister(payload({ ...values, password })).password), !valid));
test('confirmation matches exactly; profile and booking validation keep old behavior', () => {
  assert.ok(validateRegister({ ...values, confirmPassword: values.password.trim() }).confirmPassword);
  assert.deepEqual(validateProfile({ fullName: 'AB', email: 'a@b.c', phone: '0201234567' }), {});
  assert.ok(validateProfile({ fullName: 'A', email: 'a@example.com', phone: '0901234567' }).fullName);
});
test('service sends only contract fields and leaves password bytes intact', async () => {
  let seen;
  const result = await registerAccount({ ...values, role: 'ADMIN', trang_thai: 0, password_hash: 'evil' }, async (path, options) => {
    seen = { path, ...options }; return { status: 201, body: { success: true, data: user, message: registered.message } };
  });
  assert.deepEqual(seen, { path: '/auth/register', method: 'POST', body: { email: user.email, ho_ten: user.ho_ten, sdt: user.sdt, password: values.password } });
  assert.deepEqual(result, registered);
});
test('service rejects unexpected status, null user, privileged/default-invalid results', async () => {
  for (const [status, data] of [[200, user],[201,null],[201,{ ...user, role: 'ADMIN' }],[201,{ ...user, trang_thai: 0 }],[201,{ ...user, user_id: 0 }]]) {
    await assert.rejects(registerAccount(values, async () => ({ status, body: { success: true, data, message: 'ok' } })), { code: 'INVALID_RESPONSE' });
  }
});
test('invalid form sends no request and does not enter loading', async () => {
  let calls = 0; const pending = [];
  const submit = createRegistrationSubmission(async () => { calls++; return registered; }, state => pending.push(state));
  assert.equal((await submit({ ...values, phone: '' })).kind, 'validation'); assert.equal(calls, 0); assert.deepEqual(pending, []);
});
test('loading guard blocks rapid submits and resubmit after success; returns login route', async () => {
  let resolve, calls = 0; const pending = [];
  const submit = createRegistrationSubmission(async () => { calls++; return new Promise(done => { resolve = done; }); }, state => pending.push(state));
  const first = submit(values); assert.deepEqual(pending, [true]);
  assert.deepEqual(await submit(values), { kind: 'busy' }); assert.equal(calls, 1);
  resolve(registered); const result = await first;
  assert.equal(result.kind, 'success'); assert.equal(result.redirectTo, '/dang-nhap?registered=success'); assert.equal(result.message, registered.message);
  assert.deepEqual(pending, [true,false]); assert.deepEqual(await submit(values), { kind: 'busy' }); assert.equal(calls, 1);
});
test('duplicate email is a field error, releases loading, allows corrected submission', async () => {
  let calls = 0; const pending = [];
  const submit = createRegistrationSubmission(async () => { if (++calls === 1) throw new ApiError(409, 'DUPLICATE_EMAIL'); return registered; }, state => pending.push(state));
  const failed = await submit(values); assert.equal(failed.kind, 'failure'); assert.ok(failed.errors.email);
  assert.equal((await submit({ ...values, email: 'other@example.test' })).kind, 'success'); assert.deepEqual(pending, [true,false,true,false]);
});
test('network, timeout, 400/404/429/500 and unknown errors have safe Vietnamese feedback', () => {
  for (const error of [new ApiError(0,'NETWORK_ERROR'),new ApiError(0,'TIMEOUT'),new ApiError(400,'VALIDATION_ERROR'),new ApiError(404,'NOT_FOUND'),new ApiError(429,'RATE_LIMITED'),new ApiError(500,'INTERNAL_ERROR'),Error('secret SQL password')]) {
    const failed = registrationFailure(error); assert.ok(failed.message.length > 10); assert.equal(failed.message.includes('secret'), false);
  }
});
test('real service plus API client handles 409 without success or redirect', async () => {
  const request = createApiClient({ csrf: false, baseUrl: '/api', fetcher: async () => Response.json({ success:false, data:null, code:'DUPLICATE_EMAIL', message:'Email đã được sử dụng' }, { status:409 }) });
  const submit = createRegistrationSubmission(v => registerAccount(v,request));
  const result = await submit(values); assert.equal(result.kind,'failure'); assert.ok(result.errors.email); assert.equal(result.redirectTo,undefined);
});
