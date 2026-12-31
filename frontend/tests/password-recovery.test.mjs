import test from 'node:test';
import assert from 'node:assert/strict';
import { requestPasswordReset, resetPassword } from '../src/features/auth/auth.api.ts';
import {
  forgotPasswordFailure,
  isValidResetToken,
  resetPasswordFailure,
} from '../src/features/auth/passwordRecovery.ts';
import {
  validateForgotPassword,
  validateRegister,
  validateResetPassword,
} from '../src/features/auth/validation.ts';
import { isCustomerPage } from '../src/features/chatbot/customerNavigation.ts';
import { ApiError, createApiClient } from '../src/services/apiClient.ts';

const validToken = '0123456789abcdef'.repeat(4);

test('requestPasswordReset and resetPassword send exact contract path, method, CSRF header, and body while preserving password whitespace', async () => {
  const calls = [];
  const client = createApiClient({
    baseUrl: 'https://spa.test/api',
    fetcher: async (raw, options = {}) => {
      const path = new URL(raw).pathname;
      if (path === '/api/auth/csrf') {
        return Response.json({ success: true, data: { csrf_token: 'csrf-recovery' }, message: 'ok' });
      }
      calls.push({
        path,
        method: options.method,
        csrf: options.headers['X-CSRF-Token'],
        rawBody: options.body,
        body: JSON.parse(options.body),
      });
      return Response.json({ success: true, data: null, message: 'Thành công' }, { status: 200 });
    },
  });

  await requestPasswordReset('  USER.Name+1@Example.TEST  ', client);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], {
    path: '/api/auth/forgot-password',
    method: 'POST',
    csrf: 'csrf-recovery',
    rawBody: JSON.stringify({ email: 'user.name+1@example.test' }),
    body: { email: 'user.name+1@example.test' },
  });

  const edgeWhitespacePassword = '  Mật khẩu mới 123!  ';
  await resetPassword(validToken, edgeWhitespacePassword, client);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], {
    path: '/api/auth/reset-password',
    method: 'POST',
    csrf: 'csrf-recovery',
    rawBody: JSON.stringify({ token: validToken, password: edgeWhitespacePassword }),
    body: { token: validToken, password: edgeWhitespacePassword },
  });
  assert.deepEqual(Object.keys(calls[1].body), ['token', 'password']);

  for (const [fn, args] of [
    [requestPasswordReset, ['an@example.test']],
    [resetPassword, [validToken, 'MậtKhẩu123!']],
  ]) {
    await assert.rejects(
      fn(...args, async () => ({ status: 201, body: { success: true, data: null, message: 'wrong status' } })),
      { code: 'INVALID_RESPONSE' },
    );
    await assert.rejects(
      fn(...args, async () => ({ status: 200, body: { success: true, data: { leaked: true }, message: 'non-null data' } })),
      { code: 'INVALID_RESPONSE' },
    );
  }
});

test('validateForgotPassword reuses account email rules without mutating input', () => {
  const input = { email: '  AN@EXAMPLE.COM  ' };
  assert.deepEqual(validateForgotPassword(input), {});
  assert.equal(input.email, '  AN@EXAMPLE.COM  ');

  for (const invalidEmail of ['', '   ', 'not-an-email', '.an@example.com', 'a..b@example.com', 'a@b.c', `${'a'.repeat(245)}@example.test`]) {
    assert.ok(validateForgotPassword({ email: invalidEmail }).email, invalidEmail);
  }
});

test('validateResetPassword enforces 8+ Unicode chars, non-whitespace, <=72 UTF-8 bytes, exact confirmation, and matches validateRegister', () => {
  const cases = [
    ['7 Unicode emojis', '😀'.repeat(7), false],
    ['8 Unicode emojis (32 UTF-8 bytes)', '😀'.repeat(8), true],
    ['72 ASCII bytes', 'a'.repeat(72), true],
    ['73 ASCII bytes', 'a'.repeat(73), false],
    ['72 UTF-8 bytes Vietnamese', 'ắ'.repeat(24), true],
    ['75 UTF-8 bytes Vietnamese', 'ắ'.repeat(25), false],
    ['whitespace only (8 spaces)', '        ', false],
    ['7 chars short', '1234567', false],
    ['leading and trailing spaces preserved', '  Mật khẩu 123!  ', true],
  ];

  for (const [label, password, valid] of cases) {
    const resetErrors = validateResetPassword({ password, confirmPassword: password });
    const registerErrors = validateRegister({
      fullName: 'Nguyễn An',
      email: 'an@example.test',
      phone: '0901234567',
      password,
      confirmPassword: password,
    });
    assert.equal(Boolean(resetErrors.password), !valid, label);
    assert.equal(resetErrors.password, registerErrors.password, label);
  }

  assert.ok(validateResetPassword({ password: 'MậtKhẩu123!', confirmPassword: '' }).confirmPassword);
  assert.ok(validateResetPassword({ password: '  MậtKhẩu123!  ', confirmPassword: 'MậtKhẩu123!' }).confirmPassword);
  assert.deepEqual(validateResetPassword({ password: '  MậtKhẩu123!  ', confirmPassword: '  MậtKhẩu123!  ' }), {});
});

test('isValidResetToken accepts only 64 lowercase hexadecimal characters', () => {
  assert.equal(isValidResetToken(validToken), true);
  assert.equal(isValidResetToken('a'.repeat(64)), true);
  assert.equal(isValidResetToken('0'.repeat(64)), true);

  for (const bad of [
    null,
    undefined,
    '',
    'a'.repeat(63),
    'a'.repeat(65),
    'A'.repeat(64),
    'g'.repeat(64),
    ` ${validToken}`,
    `${validToken} `,
    `${validToken.slice(0, 63)}-`,
  ]) {
    assert.equal(isValidResetToken(bad), false, String(bad));
  }
});

test('forgotPasswordFailure and resetPasswordFailure map 503, INVALID_RESET_TOKEN, 429, TIMEOUT, CSRF, and network errors safely', () => {
  const mailDown = forgotPasswordFailure(new ApiError(503, 'MAIL_UNAVAILABLE'));
  assert.match(mailDown.message, /chưa sẵn sàng/i);

  const forgotRateLimited = forgotPasswordFailure(new ApiError(429, 'RATE_LIMITED'));
  assert.match(forgotRateLimited.message, /quá nhiều lần/i);

  const forgotTimeout = forgotPasswordFailure(new ApiError(0, 'TIMEOUT'));
  assert.match(forgotTimeout.message, /kiểm tra hộp thư/i);

  const forgotNetwork = forgotPasswordFailure(new ApiError(0, 'NETWORK_ERROR'));
  assert.match(forgotNetwork.message, /kết nối/i);

  const forgotCsrf = forgotPasswordFailure(new ApiError(403, 'CSRF_INVALID'));
  assert.match(forgotCsrf.message, /phiên/i);

  const invalidToken = resetPasswordFailure(new ApiError(400, 'INVALID_RESET_TOKEN'));
  assert.equal(invalidToken.invalidToken, true);
  assert.match(invalidToken.message, /không hợp lệ|hết hạn|đã được sử dụng/i);

  const validationErr = resetPasswordFailure(new ApiError(400, 'VALIDATION_ERROR'));
  assert.equal(validationErr.invalidToken, false);

  const resetRateLimited = resetPasswordFailure(new ApiError(429, 'RATE_LIMITED'));
  assert.equal(resetRateLimited.invalidToken, false);
  assert.match(resetRateLimited.message, /quá nhiều lần/i);

  const resetTimeout = resetPasswordFailure(new ApiError(0, 'TIMEOUT'));
  assert.equal(resetTimeout.invalidToken, false);
  assert.match(resetTimeout.message, /thử đăng nhập trước/i);

  const resetNetwork = resetPasswordFailure(new ApiError(0, 'NETWORK_ERROR'));
  assert.equal(resetNetwork.invalidToken, false);
  assert.match(resetNetwork.message, /kết nối/i);

  const unknown = resetPasswordFailure(new Error('internal stack trace secret'));
  assert.equal(unknown.message.includes('secret'), false);
});

test('password recovery routes are excluded from customer chatbot pages', () => {
  assert.equal(isCustomerPage('/reset-password'), false);
  assert.equal(isCustomerPage('/quen-mat-khau'), false);
});
