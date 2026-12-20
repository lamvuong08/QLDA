import { normalizePhone, validateRegister } from '../auth/validation.ts';
import type { FormErrors } from '../auth/validation.ts';

export type AccountRole = 'CUSTOMER' | 'STAFF' | 'ADMIN';
export type RoleFilter = AccountRole | 'all';
export type StatusFilter = 'all' | 'active' | 'locked';

export type AdminAccount = {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: AccountRole;
  active: boolean;
};

export type NewAccountValues = { fullName: string; email: string; phone: string; password: string; role: AccountRole };
export type EditAccountValues = { fullName: string; phone: string; role: AccountRole };

export const accountRoles: AccountRole[] = ['CUSTOMER', 'STAFF', 'ADMIN'];
export const roleLabels: Record<AccountRole, string> = { CUSTOMER: 'Khách hàng', STAFF: 'Nhân viên Spa', ADMIN: 'Quản trị' };

export function statusLabel(active: boolean) {
  return active ? 'Hoạt động' : 'Đã khóa';
}

export function formatAccountCode(id: number) {
  return `U-${String(id).padStart(2, '0')}`;
}

export function validateNewAccount(values: NewAccountValues): FormErrors<NewAccountValues> {
  const { confirmPassword: _confirm, phone, ...errors } = validateRegister({ ...values, confirmPassword: values.password });
  return {
    ...errors,
    ...(values.phone.trim() && phone ? { phone } : {}),
    ...(!accountRoles.includes(values.role) ? { role: 'Vui lòng chọn vai trò hợp lệ.' } : {}),
  };
}

export function validateAccountEdit(values: EditAccountValues): FormErrors<EditAccountValues> {
  const errors: FormErrors<EditAccountValues> = {};
  const name = values.fullName.trim();
  if (!name || name.length > 100) errors.fullName = 'Họ tên cần từ 1 đến 100 ký tự.';
  if (values.phone.trim() && !/^0[35789][0-9]{8}$/.test(normalizePhone(values.phone))) {
    errors.phone = 'Nhập số di động 10 chữ số, đầu 03/05/07/08/09 hoặc +84 tương ứng.';
  }
  if (!accountRoles.includes(values.role)) errors.role = 'Vui lòng chọn vai trò hợp lệ.';
  return errors;
}

export function selfAccessError(actorId: number, targetId: number, changes: { role?: AccountRole; active?: boolean }) {
  if (actorId === targetId && ((changes.role !== undefined && changes.role !== 'ADMIN') || changes.active === false)) {
    return 'Không thể tự hạ quyền hoặc tự khóa tài khoản quản trị đang sử dụng.';
  }
}

export function createAccountSubmission() {
  let pending = false;
  return {
    isPending: () => pending,
    async run(write: () => Promise<AdminAccount>, onSuccess: (account: AdminAccount) => void, onError: (error: unknown) => void) {
      if (pending) return;
      pending = true;
      try {
        onSuccess(await write());
      } catch (error) {
        onError(error);
      } finally {
        pending = false;
      }
    },
  };
}
