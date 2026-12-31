import assert from 'node:assert/strict';
import test from 'node:test';
import { changePassword, updateProfile } from '../src/features/auth/auth.api.ts';
import {
  changePasswordFailure,
  profileUpdateFailure,
  resolveChangePasswordFailure,
} from '../src/features/auth/profileErrors.ts';
import {
  buildProfileUpdatePatch,
  validateChangePassword,
  validateProfileEdit,
} from '../src/features/auth/validation.ts';
import { ApiError } from '../src/services/apiClient.ts';

const serverAccountPayload = {
  user_id: 7,
  email: 'an@example.test',
  ho_ten: 'Nguyễn Văn An',
  sdt: '0901234567',
  avatar: null,
  role: 'CUSTOMER',
  trang_thai: 1,
  hoso: { loai_da: 'Hỗn hợp', ghi_chu_suc_khoe: null },
};

test('updateProfile sends PATCH /users/me with strict changed fields only and strips hoso from returned AccountUser', async () => {
  const calls = [];
  const fakeRequest = async (path, options) => {
    calls.push({ path, options });
    return {
      status: 200,
      body: { success: true, data: serverAccountPayload, message: 'OK' },
    };
  };

  const user = await updateProfile(
    {
      ho_ten: '  Nguyễn Văn An  ',
      sdt: '+84 (901) 234-567',
      // Runtime extra properties must never leak into strict backend body
      email: 'hacker@example.test',
      role: 'ADMIN',
    },
    fakeRequest,
  );

  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, '/users/me');
  assert.equal(calls[0].options.method, 'PATCH');
  assert.deepEqual(calls[0].options.body, {
    ho_ten: 'Nguyễn Văn An',
    sdt: '0901234567',
  });
  assert.equal('hoso' in user, false);
  assert.deepEqual(user, {
    user_id: 7,
    email: 'an@example.test',
    ho_ten: 'Nguyễn Văn An',
    sdt: '0901234567',
    avatar: null,
    role: 'CUSTOMER',
    trang_thai: 1,
  });

  // Clearing phone for STAFF/ADMIN sends explicit null
  await updateProfile({ sdt: null }, fakeRequest);
  assert.deepEqual(calls[1].options.body, { sdt: null });

  // Empty patch is rejected before touching network
  await assert.rejects(() => updateProfile({}, fakeRequest), {
    status: 400,
    code: 'VALIDATION_ERROR',
  });
  assert.equal(calls.length, 2);
});

test('changePassword sends PATCH /users/me/password with exact fields and preserves password whitespace', async () => {
  const calls = [];
  const fakeRequest = async (path, options) => {
    calls.push({ path, options });
    return {
      status: 200,
      body: { success: true, data: null, message: 'Đổi mật khẩu thành công' },
    };
  };

  await changePassword(
    {
      currentPassword: '  old secret 123 ',
      newPassword: ' new secret 456  ',
      confirmPassword: ' new secret 456  ',
    },
    fakeRequest,
  );

  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, '/users/me/password');
  assert.equal(calls[0].options.method, 'PATCH');
  assert.deepEqual(calls[0].options.body, {
    current_password: '  old secret 123 ',
    new_password: ' new secret 456  ',
  });
});

test('buildProfileUpdatePatch includes only changed fields and ignores cosmetic phone formatting', () => {
  const current = { ho_ten: 'Nguyễn An', sdt: '0901234567' };

  assert.deepEqual(
    buildProfileUpdatePatch(current, { fullName: '  Nguyễn An ', phone: '+84 901-234-567' }),
    {},
  );
  assert.deepEqual(
    buildProfileUpdatePatch(current, { fullName: 'Nguyễn Bình', phone: '0901234567' }),
    { ho_ten: 'Nguyễn Bình' },
  );
  assert.deepEqual(
    buildProfileUpdatePatch(current, { fullName: 'Nguyễn An', phone: '0987654321' }),
    { sdt: '0987654321' },
  );
  assert.deepEqual(
    buildProfileUpdatePatch(current, { fullName: 'Nguyễn An', phone: '   ' }),
    { sdt: null },
  );
  assert.deepEqual(
    buildProfileUpdatePatch({ ho_ten: 'Trần B', sdt: null }, { fullName: 'Trần B', phone: '' }),
    {},
  );
});

test('validateProfileEdit enforces empty phone rules by role and 1..100 char fullName', () => {
  assert.ok(validateProfileEdit({ fullName: 'Nguyễn An', phone: '' }, 'CUSTOMER').phone);
  assert.deepEqual(validateProfileEdit({ fullName: 'Trần Nhân Viên', phone: '' }, 'STAFF'), {});
  assert.deepEqual(validateProfileEdit({ fullName: 'Lê Quản Trị', phone: '   ' }, 'ADMIN'), {});

  for (const role of ['CUSTOMER', 'STAFF', 'ADMIN']) {
    assert.deepEqual(
      validateProfileEdit({ fullName: 'Nguyễn An', phone: '+84 912 345 678' }, role),
      {},
    );
    assert.ok(validateProfileEdit({ fullName: '   ', phone: '0912345678' }, role).fullName);
    assert.ok(validateProfileEdit({ fullName: 'A'.repeat(101), phone: '0912345678' }, role).fullName);
    assert.ok(validateProfileEdit({ fullName: 'Nguyễn An', phone: '0123456789' }, role).phone);
  }
});

test('validateChangePassword rejects identical new/current passwords and enforces password policy without trimming', () => {
  assert.deepEqual(
    validateChangePassword({
      currentPassword: 'oldPassword123',
      password: 'newPassword456',
      confirmPassword: 'newPassword456',
    }),
    {},
  );

  // Leading/trailing whitespace is significant and not trimmed
  assert.deepEqual(
    validateChangePassword({
      currentPassword: 'samePassword1',
      password: 'samePassword1 ',
      confirmPassword: 'samePassword1 ',
    }),
    {},
  );

  const same = validateChangePassword({
    currentPassword: 'samePassword1',
    password: 'samePassword1',
    confirmPassword: 'samePassword1',
  });
  assert.equal(same.password, 'Mật khẩu mới phải khác mật khẩu hiện tại.');

  assert.ok(
    validateChangePassword({
      currentPassword: '',
      password: 'newPassword456',
      confirmPassword: 'newPassword456',
    }).currentPassword,
  );
  assert.ok(
    validateChangePassword({
      currentPassword: 'oldPassword123',
      password: '        ',
      confirmPassword: '        ',
    }).password,
  );
  assert.ok(
    validateChangePassword({
      currentPassword: 'oldPassword123',
      password: 'newPassword456',
      confirmPassword: 'differentPassword',
    }).confirmPassword,
  );
});

test('resolveChangePasswordFailure distinguishes wrong current password, expired session, network loss on 401, and TIMEOUT', async () => {
  const auth401 = new ApiError(401, 'UNAUTHORIZED');

  // 1. Probe /users/me succeeds -> wrong current password, keep session alive
  const wrongPassword = await resolveChangePasswordFailure(auth401, async () => ({ user_id: 7 }));
  assert.deepEqual(wrongPassword, {
    sessionExpired: false,
    message: 'Mật khẩu hiện tại không đúng.',
  });

  // 2. Probe /users/me also returns 401 -> session expired
  const expiredSession = await resolveChangePasswordFailure(auth401, async () => {
    throw new ApiError(401, 'UNAUTHORIZED');
  });
  assert.equal(expiredSession.sessionExpired, true);
  assert.match(expiredSession.message, /Phiên đăng nhập đã hết hạn/);

  // 3. Probe /users/me fails due to network loss -> do not log out, allow retry
  const lostNetwork = await resolveChangePasswordFailure(auth401, async () => {
    throw new ApiError(0, 'NETWORK_ERROR');
  });
  assert.equal(lostNetwork.sessionExpired, false);
  assert.match(lostNetwork.message, /Chưa kiểm tra được phiên đăng nhập/);

  // Non-401 cases (TIMEOUT, 429, profileUpdateFailure)
  const timeoutOutcome = await resolveChangePasswordFailure(new ApiError(0, 'TIMEOUT'), async () => {
    throw new Error('must not probe on non-401');
  });
  assert.equal(timeoutOutcome.sessionExpired, false);
  assert.equal(
    timeoutOutcome.message,
    changePasswordFailure(new ApiError(0, 'TIMEOUT')).message,
  );
  assert.match(timeoutOutcome.message, /mật khẩu mới/);

  assert.equal(profileUpdateFailure(new ApiError(401, 'UNAUTHORIZED')).sessionExpired, true);
  assert.equal(profileUpdateFailure(new ApiError(403, 'CSRF_INVALID')).forbidden, false);
  assert.equal(profileUpdateFailure(new ApiError(403, 'FORBIDDEN')).forbidden, true);
});
