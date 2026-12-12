import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import { normalizePhone } from './validation.ts';
import type { RegisterValues } from './validation.ts';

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
