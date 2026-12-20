import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiEnvelope, ApiRequest } from '../../services/apiClient.ts';
import { normalizePhone } from '../auth/validation.ts';
import { accountRoles } from './accounts.ts';
import type { AccountRole, AdminAccount, EditAccountValues, NewAccountValues, RoleFilter, StatusFilter } from './accounts.ts';

type AccountStatus = 0 | 1;
type AccountDto = {
  user_id: number;
  ho_ten: string;
  email: string;
  sdt: string | null;
  role: AccountRole;
  trang_thai: AccountStatus | boolean;
  avatar?: string | null;
  ngay_tao?: string | null;
  ngay_cap_nhat?: string | null;
};

type CreateAccountPayload = { ho_ten: string; email: string; sdt: string | null; password: string; role: AccountRole };
export type UpdateAccountPayload = Partial<Pick<CreateAccountPayload, 'ho_ten' | 'sdt' | 'role'> & { trang_thai: AccountStatus }>;
export type AccountListQuery = { search: string; role: RoleFilter; status: StatusFilter; page: number; limit?: number };
type AccountPagination = { page: number; limit: number; total: number; total_pages: number };
type AccountListResponse = ApiEnvelope<AccountDto[]> & { pagination: AccountPagination };
export type AccountPage = { accounts: AdminAccount[]; pagination: AccountPagination };

function invalidResponse(): never {
  throw new ApiError(200, 'INVALID_RESPONSE');
}

function mapAccount(account: AccountDto): AdminAccount {
  if (!account || !Number.isSafeInteger(account.user_id) || account.user_id < 1
    || typeof account.ho_ten !== 'string' || typeof account.email !== 'string'
    || (account.sdt !== null && typeof account.sdt !== 'string')
    || !accountRoles.includes(account.role)
    || ![0, 1, false, true].includes(account.trang_thai)) invalidResponse();
  return {
    id: account.user_id,
    fullName: account.ho_ten,
    email: account.email,
    phone: account.sdt,
    role: account.role,
    active: account.trang_thai === 1 || account.trang_thai === true,
  };
}

export function accountChanges(account: AdminAccount, values: EditAccountValues): UpdateAccountPayload {
  const name = values.fullName.trim();
  const phone = values.phone.trim() ? normalizePhone(values.phone) : null;
  return {
    ...(name !== account.fullName ? { ho_ten: name } : {}),
    ...(phone !== (account.phone || null) ? { sdt: phone } : {}),
    ...(values.role !== account.role ? { role: values.role } : {}),
  };
}

const usersPath = '/admin/users';

export function createAdminAccountsApi(request: ApiRequest = apiRequest) {
  return {
    async list({ search, role, status, page, limit = 20 }: AccountListQuery): Promise<AccountPage> {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search.trim()) params.set('search', search.trim());
      if (role !== 'all') params.set('role', role);
      if (status !== 'all') params.set('trang_thai', status === 'active' ? '1' : '0');
      const { body } = await request<AccountDto[]>(`${usersPath}?${params}`);
      const { data, pagination } = body as AccountListResponse;
      if (!Array.isArray(data) || !pagination
        || ![pagination.page, pagination.limit, pagination.total, pagination.total_pages].every(Number.isSafeInteger)
        || pagination.page < 1 || pagination.limit < 1 || pagination.total < 0 || pagination.total_pages < 0) invalidResponse();
      return { accounts: data.map(mapAccount), pagination };
    },
    async detail(id: number) {
      const { body } = await request<AccountDto>(`${usersPath}/${id}`);
      const account = mapAccount(body.data);
      return account.id === id ? account : invalidResponse();
    },
    async create(values: NewAccountValues) {
      const payload: CreateAccountPayload = {
        ho_ten: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        sdt: values.phone.trim() ? normalizePhone(values.phone) : null,
        password: values.password,
        role: values.role,
      };
      const { body } = await request<AccountDto>(usersPath, { method: 'POST', body: payload });
      return mapAccount(body.data);
    },
    async update(id: number, changes: UpdateAccountPayload) {
      const { body } = await request<AccountDto>(`${usersPath}/${id}`, { method: 'PATCH', body: changes });
      return mapAccount(body.data);
    },
  };
}

export const adminAccountsApi = createAdminAccountsApi();

const accountErrors: ReadonlyMap<string, string> = new Map([
  ['DUPLICATE_EMAIL', 'Email đã được sử dụng cho tài khoản khác.'],
  ['USER_NOT_FOUND', 'Tài khoản không còn tồn tại. Vui lòng tải lại danh sách.'],
  ['SELF_ACCESS_CHANGE', 'Không thể tự hạ quyền hoặc tự khóa tài khoản quản trị đang sử dụng.'],
  ['LAST_ADMIN', 'Hệ thống cần ít nhất một tài khoản quản trị đang hoạt động.'],
  ['NETWORK_ERROR', 'Không thể kết nối đến máy chủ. Vui lòng thử lại.'],
  ['TIMEOUT', 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.'],
]);

const statusErrors: ReadonlyMap<number, string> = new Map([
  [400, 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.'],
  [401, 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'],
  [403, 'Bạn không có quyền thực hiện thao tác này.'],
  [404, 'Tài khoản không còn tồn tại. Vui lòng tải lại danh sách.'],
  [409, 'Dữ liệu đã thay đổi. Vui lòng tải lại và thử lại.'],
  [429, 'Có quá nhiều yêu cầu. Vui lòng thử lại sau.'],
]);

export function accountErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code.startsWith('CSRF_')) return 'Không xác minh được yêu cầu. Vui lòng thử lại.';
    return accountErrors.get(error.code) ?? statusErrors.get(error.status) ?? 'Máy chủ gặp lỗi. Vui lòng thử lại sau.';
  }
  return 'Đã xảy ra lỗi. Vui lòng thử lại.';
}
