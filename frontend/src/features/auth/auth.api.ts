import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import { normalizePhone } from './validation.ts';
import type { LoginValues, ProfileUpdatePatch, RegisterValues } from './validation.ts';

export type RegisteredUser = { user_id: number; email: string; ho_ten: string; sdt: string; role: 'CUSTOMER'; trang_thai: 1 };

export async function registerAccount(values: RegisterValues, request: ApiRequest = apiRequest) {
  const result = await request<RegisteredUser>('/auth/register', {
    method: 'POST',
    body: { email: values.email.trim().toLowerCase(), ho_ten: values.fullName.trim(), sdt: normalizePhone(values.phone), password: values.password },
  });
  const user = result.body.data;
  if (result.status !== 201 || !user || !Number.isInteger(user.user_id) || user.user_id < 1 || user.role !== 'CUSTOMER' || user.trang_thai !== 1) throw new ApiError(result.status, 'INVALID_RESPONSE');
  return { user, message: result.body.message };
}

export type UserRole = 'CUSTOMER' | 'STAFF' | 'ADMIN';
export type AccountUser = { user_id: number; email: string; ho_ten: string; sdt: string | null; avatar: string | null; role: UserRole; trang_thai: 1 };

export function parseAccountUser(value: unknown): AccountUser {
  if (!value || typeof value !== 'object') throw new ApiError(200, 'INVALID_RESPONSE');
  const user = value as Record<string, unknown>;
  if (!Number.isSafeInteger(user.user_id) || Number(user.user_id) < 1 || typeof user.email !== 'string' || typeof user.ho_ten !== 'string' || (typeof user.sdt !== 'string' && user.sdt !== null) || !['CUSTOMER', 'STAFF', 'ADMIN'].includes(String(user.role)) || user.trang_thai !== 1) throw new ApiError(200, 'INVALID_RESPONSE');
  // Explicit allowlist: server diagnostics, credentials and role-like extra fields never enter Auth state.
  return { user_id: Number(user.user_id), email: user.email, ho_ten: user.ho_ten, sdt: user.sdt, avatar: typeof user.avatar === 'string' ? user.avatar : null, role: user.role as UserRole, trang_thai: 1 };
}
export async function loginAccount(values: LoginValues, request: ApiRequest = apiRequest) {
  const result = await request<{ user: unknown }>('/auth/login', { method: 'POST', body: { email: values.email.trim().toLowerCase(), password: values.password } });
  if (result.status !== 200 || !result.body.data || 'access_token' in result.body.data || 'token_type' in result.body.data) throw new ApiError(result.status, 'INVALID_RESPONSE');
  return parseAccountUser(result.body.data.user);
}
export async function getCurrentUser(request: ApiRequest = apiRequest) {
  return parseAccountUser((await request<unknown>('/users/me')).body.data);
}
export async function logoutAccount(request: ApiRequest = apiRequest) {
  await request('/auth/logout', { method: 'POST', body: {} });
}
export async function requestPasswordReset(email: string, request: ApiRequest = apiRequest) {
  const result = await request<null>('/auth/forgot-password', {
    method: 'POST',
    body: { email: email.trim().toLowerCase() },
  });
  if (result.status !== 200 || result.body.data !== null) throw new ApiError(result.status, 'INVALID_RESPONSE');
}
export async function resetPassword(token: string, password: string, request: ApiRequest = apiRequest) {
  const result = await request<null>('/auth/reset-password', {
    method: 'POST',
    body: { token, password },
  });
  if (result.status !== 200 || result.body.data !== null) throw new ApiError(result.status, 'INVALID_RESPONSE');
}
export async function updateProfile(patch: ProfileUpdatePatch, request: ApiRequest = apiRequest): Promise<AccountUser> {
  const body: ProfileUpdatePatch = {};
  if (patch.ho_ten !== undefined) body.ho_ten = patch.ho_ten.trim();
  if (patch.sdt !== undefined) body.sdt = patch.sdt === null ? null : normalizePhone(patch.sdt);
  if (Object.keys(body).length === 0) throw new ApiError(400, 'VALIDATION_ERROR');
  const result = await request<unknown>('/users/me', {
    method: 'PATCH',
    body,
  });
  if (result.status !== 200) throw new ApiError(result.status, 'INVALID_RESPONSE');
  return parseAccountUser(result.body.data);
}
export async function changePassword(
  values: { currentPassword: string; newPassword: string },
  request: ApiRequest = apiRequest,
) {
  const result = await request<null>('/users/me/password', {
    method: 'PATCH',
    body: {
      current_password: values.currentPassword,
      new_password: values.newPassword,
    },
  });
  if (result.status !== 200 || result.body.data !== null) throw new ApiError(result.status, 'INVALID_RESPONSE');
}
export async function getWorkspace(role: 'STAFF' | 'ADMIN', request: ApiRequest = apiRequest) {
  const user = parseAccountUser((await request<unknown>('/auth/workspaces/' + (role === 'STAFF' ? 'staff' : 'admin'))).body.data);
  if (user.role !== role) throw new ApiError(403, 'FORBIDDEN');
  return user;
}
