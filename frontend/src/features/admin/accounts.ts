import { normalizePhone, validateProfile } from '../auth/validation.ts';
import type { FormErrors } from '../auth/validation.ts';

/** Same values as `user.role` in schema web_spa_v3. */
export type AccountRole = 'CUSTOMER' | 'STAFF' | 'ADMIN';
export type RoleFilter = AccountRole | 'all';
export type StatusFilter = 'all' | 'active' | 'locked';

/**
 * Admin view of one `user` row (user_id, ho_ten, email, sdt, role, trang_thai).
 * password_hash and reset tokens are never part of this type.
 */
export type AdminAccount = { id: number; fullName: string; email: string; phone: string; role: AccountRole; active: boolean };

export type NewAccountValues = { fullName: string; email: string; phone: string; password: string; role: AccountRole };
export type AccessValues = { role: AccountRole; active: boolean };
export type EditAccountValues = Pick<AdminAccount, 'fullName' | 'email' | 'role'>;

export const accountRoles: AccountRole[] = ['CUSTOMER', 'STAFF', 'ADMIN'];
export const roleLabels: Record<AccountRole, string> = { CUSTOMER: 'Khách hàng', STAFF: 'Nhân viên Spa', ADMIN: 'Quản trị' };

export function statusLabel(active: boolean) {
  return active ? 'Hoạt động' : 'Đã khóa';
}

export function formatAccountCode(id: number) {
  return `U-${String(id).padStart(2, '0')}`;
}

function normalizeSearch(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLocaleLowerCase('vi').trim();
}

export function filterAccounts(accounts: AdminAccount[], query: string, role: RoleFilter, status: StatusFilter = 'all') {
  const search = normalizeSearch(query);
  return accounts.filter(account =>
    (role === 'all' || account.role === role)
    && (status === 'all' || account.active === (status === 'active'))
    && (normalizeSearch(account.fullName).includes(search) || account.email.toLowerCase().includes(search)),
  );
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function validateAccountFields(values: EditAccountValues & { phone: string }, accounts: AdminAccount[], targetId?: number) {
  const errors: FormErrors<EditAccountValues & { phone: string }> = validateProfile(values);
  const email = normalizeEmail(values.email);
  if (!errors.fullName && values.fullName.trim().length > 100) errors.fullName = 'Họ tên tối đa 100 ký tự.';
  if (!errors.email && email.length > 254) errors.email = 'Email tối đa 254 ký tự.';
  if (!errors.email && accounts.some(account => account.id !== targetId && normalizeEmail(account.email) === email)) {
    errors.email = 'Email đã được dùng cho tài khoản khác.';
  }
  if (!accountRoles.includes(values.role)) errors.role = 'Vui lòng chọn vai trò hợp lệ.';
  return errors;
}

export function validateNewAccount(values: NewAccountValues, accounts: AdminAccount[]): FormErrors<NewAccountValues> {
  const errors: FormErrors<NewAccountValues> = validateAccountFields(values, accounts);
  if ([...values.password].length < 8 || !values.password.trim()) errors.password = 'Mật khẩu cần ít nhất 8 ký tự.';
  else if (new TextEncoder().encode(values.password).length > 72) errors.password = 'Mật khẩu quá dài, tối đa 72 byte.';
  return errors;
}

export function validateAccountEdit(accounts: AdminAccount[], actorId: number, account: AdminAccount, values: EditAccountValues) {
  const { phone: _phone, ...fields } = validateAccountFields({ ...values, phone: account.phone }, accounts, account.id);
  if (Object.keys(fields).length) return { fields };
  if (values.role !== account.role) {
    return { fields, message: validateAccessChange(accounts, actorId, account.id, { role: values.role, active: account.active }) };
  }
  const unchanged = values.fullName.trim() === account.fullName && normalizeEmail(values.email) === normalizeEmail(account.email);
  return { fields, message: unchanged ? 'Chưa có thay đổi nào để lưu.' : undefined };
}

export function updateAccount(accounts: AdminAccount[], targetId: number, values: EditAccountValues) {
  return accounts.map(account => account.id === targetId
    ? { ...account, fullName: values.fullName.trim(), email: normalizeEmail(values.email), role: values.role }
    : account);
}

/** Returns the new list. The password is only validated and is never kept in account data. */
export function createAccount(accounts: AdminAccount[], values: NewAccountValues) {
  const id = accounts.reduce((max, account) => Math.max(max, account.id), 0) + 1;
  const account: AdminAccount = {
    id,
    fullName: values.fullName.trim(),
    email: normalizeEmail(values.email),
    phone: normalizePhone(values.phone),
    role: values.role,
    active: true,
  };
  return { accounts: [...accounts, account], account };
}

export function validateAccessChange(accounts: AdminAccount[], actorId: number, targetId: number, values: AccessValues) {
  const target = accounts.find(account => account.id === targetId);
  if (!target) return 'Không tìm thấy tài khoản cần chỉnh sửa.';
  if (!accountRoles.includes(values.role)) return 'Vui lòng chọn vai trò hợp lệ.';
  if (target.role === values.role && target.active === values.active) return 'Chưa có thay đổi nào để lưu.';
  if (targetId === actorId && (values.role !== 'ADMIN' || !values.active)) return 'Không thể tự hạ quyền hoặc tự khóa tài khoản quản trị đang sử dụng.';
  const removesActiveAdmin = target.role === 'ADMIN' && target.active && (values.role !== 'ADMIN' || !values.active);
  if (removesActiveAdmin && !accounts.some(account => account.id !== targetId && account.role === 'ADMIN' && account.active)) {
    return 'Hệ thống cần ít nhất một tài khoản quản trị đang hoạt động.';
  }
  return undefined;
}

export function updateAccess(accounts: AdminAccount[], targetId: number, values: AccessValues) {
  return accounts.map(account => account.id === targetId ? { ...account, role: values.role, active: values.active } : account);
}
