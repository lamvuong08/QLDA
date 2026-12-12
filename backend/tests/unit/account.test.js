import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createAuthService, safeUser } from '../../src/modules/auth/auth.service.js';
import { createUserService } from '../../src/modules/auth/user.service.js';
import { createTokens } from '../../src/utils/jwt.js';
import { authorize } from '../../src/middlewares/authorize.js';
import { createAuthenticate } from '../../src/middlewares/authenticate.js';
import { registerSchema, profileSchema, resetSchema } from '../../src/modules/auth/auth.validation.js';
import { hashPassword, comparePassword } from '../../src/utils/password.js';
import { assertTestDatabase } from '../../scripts/test-database.js';
import { memoryRepository, captureMailer, config, passwordTools } from '../helpers/memory.js';

const input = { email: 'account@example.test', password: 'TestPassword123!', ho_ten: 'Test User', sdt: '0901234567' };
function fixture() {
  const repository = memoryRepository(), mailer = captureMailer(), tokens = createTokens(config);
  const auth = createAuthService({ repository, mailer, tokens, config, passwordTools });
  return { repository, mailer, tokens, auth, users: createUserService(repository) };
}
test('bcrypt hashes and verifies the actual password', async () => {
  const hash = await hashPassword(input.password, 4);
  assert.notEqual(hash, input.password);
  assert.equal(await comparePassword(input.password, hash), true);
  assert.equal(await comparePassword('wrong', hash), false);
});
test('register normalizes email and rejects privileged/unknown fields', () => {
  assert.equal(registerSchema.parse({ ...input, email: '  TEST@EXAMPLE.COM ' }).email, 'test@example.com');
  for (const extra of [{ role: 'ADMIN' }, { role: 'STAFF' }, { trang_thai: 0 }, { password_hash: 'x' }]) assert.equal(registerSchema.safeParse({ ...input, ...extra }).success, false);
});
test('validation enforces email/name/phone and bcrypt UTF-8 byte limit', () => {
  for (const data of [{ ...input, email: 'bad' }, { ...input, ho_ten: '' }, { ...input, sdt: 'abc' }, { ...input, password: '123' }, { ...input, password: 'ắ'.repeat(25) }, {}]) assert.equal(registerSchema.safeParse(data).success, false);
});
test('profile validates dates, ENUM, sizes and mass assignment', () => {
  for (const data of [{}, { user_id: 2 }, { role: 'ADMIN' }, { trang_thai: 1 }, { email: 'other@example.test' }, { ngay_sinh: '2024-02-30' }, { ngay_sinh: '2999-01-01' }, { gioi_tinh: 'INVALID' }, { avatar: 'javascript:alert(1)' }, { ghi_chu_suc_khoe: 'x'.repeat(2001) }]) assert.equal(profileSchema.safeParse(data).success, false);
  assert.equal(profileSchema.safeParse({ ngay_sinh: '2000-02-29', gioi_tinh: 'KHONG_TIET_LO', sdt: null }).success, true);
});
test('reset validation requires hex token and valid password', () => {
  assert.equal(resetSchema.safeParse({ token: 'a'.repeat(64), password: input.password }).success, true);
  assert.equal(resetSchema.safeParse({ token: 'short', password: input.password }).success, false);
});
test('register saves allowed fields, hashes password, returns no secrets', async () => {
  const f = fixture(); const user = await f.auth.register({ ...input, role: 'ADMIN' });
  assert.equal(user.role, 'CUSTOMER'); assert.equal(user.password_hash, undefined);
  const dbUser = await f.repository.findByEmail(input.email);
  assert.equal(await comparePassword(input.password, dbUser.password_hash), true);
  assert.equal(safeUser({ ...dbUser, reset_token_hash: 'secret' }).reset_token_hash, undefined);
});
test('duplicate/concurrent registration has one winner', async () => {
  const f = fixture(); const r = await Promise.allSettled([f.auth.register(input), f.auth.register(input)]);
  assert.equal(r.filter(x => x.status === 'fulfilled').length, 1); assert.equal(f.repository.rows.size, 1);
  await assert.rejects(f.auth.register(input), { status: 409 });
});
test('login issues verified JWT; wrong/missing/locked accounts have generic failures', async () => {
  const f = fixture(); await f.auth.register(input);
  const result = await f.auth.login(input); assert.equal(f.tokens.verify(result.access_token).sub, '1');
  assert.equal(result.user.password_hash, undefined);
  await assert.rejects(f.auth.login({ ...input, password: 'wrong' }), { status: 401 });
  await assert.rejects(f.auth.login({ ...input, email: 'missing@example.test' }), { status: 401 });
  f.repository.rows.get(1).trang_thai = 0; await assert.rejects(f.auth.login(input), { status: 401 });
});
test('JWT rejects expired/tampered tokens, wrong algorithm/audience/subject', () => {
  const tokens = createTokens(config), good = tokens.sign({ user_id: 1, role: 'ADMIN' });
  assert.equal(tokens.verify(good).sub, '1'); assert.throws(() => tokens.verify(`${good.slice(0, -8)}invalid`));
  for (const options of [{ expiresIn: -1 }, { algorithm: 'HS384' }, { audience: 'wrong' }, { subject: '0' }]) {
    const token = jwt.sign({}, config.jwtSecret, { algorithm: 'HS256', issuer: 'moc-an-spa', audience: 'moc-an-spa-client', subject: '1', ...options });
    assert.throws(() => tokens.verify(token));
  }
});
test('authentication reads current role and rejects locked/deleted accounts', async () => {
  const f = fixture(); await f.auth.register(input);
  const token = (await f.auth.login(input)).access_token;
  const middleware = createAuthenticate(f), req = { headers: { authorization: `Bearer ${token}` } };
  f.repository.rows.get(1).role = 'STAFF'; await middleware(req, {}, () => {}); assert.deepEqual(req.user, { id: 1, role: 'STAFF' });
  f.repository.rows.get(1).trang_thai = 0; await assert.rejects(middleware(req, {}, () => {}), { status: 401 });
  f.repository.rows.delete(1); await assert.rejects(middleware(req, {}, () => {}), { status: 401 });
  await assert.rejects(middleware({ headers: {} }, {}, () => {}), { status: 401 });
});
test('authorize supports multiple roles and 401/403', () => {
  let allowed = false; authorize('ADMIN', 'STAFF')({ user: { role: 'STAFF' } }, {}, () => { allowed = true; }); assert.equal(allowed, true);
  assert.throws(() => authorize('ADMIN')({ user: { role: 'CUSTOMER' } }, {}, () => {}), { status: 403 });
  assert.throws(() => authorize('ADMIN')({}, {}, () => {}), { status: 401 });
  assert.throws(() => authorize()); assert.throws(() => authorize('ROOT'));
});
test('forgot stores hash, mails raw token, reset is single-use', async () => {
  const f = fixture(); await f.auth.register(input); await f.auth.forgot(input.email);
  const token = new URL(f.mailer.messages[0].url).searchParams.get('token');
  assert.equal(token.length, 64); assert.notEqual(f.repository.rows.get(1).reset_token_hash, token);
  await f.auth.reset(token, 'Replacement123!');
  await assert.rejects(f.auth.reset(token, 'OtherPassword123!'), { status: 400 });
  await assert.rejects(f.auth.login(input), { status: 401 });
  assert.ok((await f.auth.login({ ...input, password: 'Replacement123!' })).access_token);
});
test('reset rejects expired/locked tokens; concurrent reuse has one winner', async () => {
  const f = fixture(); await f.auth.register(input); await f.auth.forgot(input.email);
  let token = new URL(f.mailer.messages.at(-1).url).searchParams.get('token');
  f.repository.rows.get(1).reset_token_expires_at = Date.now() - 1; await assert.rejects(f.auth.reset(token, input.password), { status: 400 });
  await f.auth.forgot(input.email); token = new URL(f.mailer.messages.at(-1).url).searchParams.get('token');
  f.repository.rows.get(1).trang_thai = 0; await assert.rejects(f.auth.reset(token, input.password), { status: 400 });
  f.repository.rows.get(1).trang_thai = 1;
  const r = await Promise.allSettled([f.auth.reset(token, 'Replacement123!'), f.auth.reset(token, 'DifferentPassword123!')]);
  assert.equal(r.filter(x => x.status === 'fulfilled').length, 1);
});
test('forgot handles unknown/locked users, delivery failure and disabled mail', async () => {
  const f = fixture(); await f.auth.register(input);
  assert.equal(await f.auth.forgot('missing@example.test'), undefined); assert.equal(f.mailer.messages.length, 0);
  f.repository.rows.get(1).trang_thai = 0; await f.auth.forgot(input.email); assert.equal(f.mailer.messages.length, 0);
  f.repository.rows.get(1).trang_thai = 1; f.mailer.sendReset = async () => { throw new Error('SMTP down'); };
  assert.equal(await f.auth.forgot(input.email), undefined); assert.equal(f.repository.rows.get(1).reset_token_hash, null);
  f.mailer.enabled = false; await assert.rejects(f.auth.forgot(input.email), { status: 503 });
});
test('change password checks old password and invalidates pending reset', async () => {
  const f = fixture(); await f.auth.register(input); await f.auth.forgot(input.email);
  await assert.rejects(f.auth.changePassword(1, 'wrong', 'NewPassword123!'), { status: 401 });
  await f.auth.changePassword(1, input.password, 'NewPassword123!'); assert.equal(f.repository.rows.get(1).reset_token_hash, null);
  assert.ok((await f.auth.login({ ...input, password: 'NewPassword123!' })).access_token);
});
test('profile supports missing row and updating account/profile', async () => {
  const f = fixture(); await f.auth.register(input); assert.equal((await f.users.get(1)).hoso, null);
  const result = await f.users.update(1, { ho_ten: 'Updated', gioi_tinh: 'NU' });
  assert.equal(result.ho_ten, 'Updated'); assert.equal(result.hoso.gioi_tinh, 'NU');
  await assert.rejects(f.users.get(99), { status: 401 }); await assert.rejects(f.users.update(99, { ho_ten: 'No' }), { status: 401 });
});
test('test DB guard rejects main DB, development mode and arbitrary names', () => {
  for (const c of [{ nodeEnv: 'development', db: { database: 'web_spa_test' } }, { nodeEnv: 'test', db: { database: 'web_spa_v3' } }, { nodeEnv: 'test', db: { database: 'test;DROP TABLE user' } }]) assert.throws(() => assertTestDatabase(c));
  assert.doesNotThrow(() => assertTestDatabase({ nodeEnv: 'test', db: { database: 'web_spa_test_qlda28' } }));
});

test('QLDA-12 registration requires and normalizes phone; profile policy stays unchanged', () => {
  for (const sdt of ['0301234567','0501234567','0701234567','0801234567','0901234567','+84901234567','+84 (901) 234-567']) assert.match(registerSchema.parse({ ...input, sdt }).sdt, /^0[35789][0-9]{8}$/);
  assert.equal(registerSchema.parse({ ...input, sdt: '+84 (901) 234-567' }).sdt, '0901234567');
  for (const sdt of [undefined,null,'','0201234567','0601234567','+840901234567','090123456','09012345678','++84901234567','090/1234567']) assert.equal(registerSchema.safeParse({ ...input, sdt }).success, false);
  assert.equal(profileSchema.parse({ sdt: '+12025550123' }).sdt, '+12025550123');
  assert.equal(profileSchema.parse({ sdt: null }).sdt, null);
});
test('QLDA-12 registration uses Unicode count and UTF-8 bytes without changing password', () => {
  for (const password of ['a'.repeat(72),'ắ'.repeat(24),'😀'.repeat(8),' Mật khẩu123! ']) assert.equal(registerSchema.parse({ ...input, password }).password, password);
  for (const password of ['1234567','😀'.repeat(7),'a'.repeat(73),'ắ'.repeat(25),'        ','\t'.repeat(8)]) assert.equal(registerSchema.safeParse({ ...input, password }).success, false);
});
