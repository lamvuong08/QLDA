import { ApiError } from '../../services/apiClient.ts';
import { registerAccount } from './auth.api.ts';
import { validateRegister } from './validation.ts';
import type { FormErrors, RegisterValues } from './validation.ts';

export type RegistrationResult =
  | { kind: 'busy' }
  | { kind: 'validation'; errors: FormErrors<RegisterValues> }
  | { kind: 'failure'; errors: FormErrors<RegisterValues>; message: string }
  | { kind: 'success'; message: string; redirectTo: string };

export function registrationFailure(error: unknown): { errors: FormErrors<RegisterValues>; message: string } {
  if (error instanceof ApiError) {
    if (error.status === 409 && error.code === 'DUPLICATE_EMAIL') return { errors: { email: 'Email đã được sử dụng. Vui lòng chọn email khác.' }, message: 'Email này đã có tài khoản.' };
    if (error.code === 'TIMEOUT') return { errors: {}, message: 'Chưa nhận được phản hồi kịp thời. Tài khoản có thể đã được tạo; hãy kiểm tra trước khi gửi lại.' };
    if (error.status === 0) return { errors: {}, message: 'Không kết nối được máy chủ. Vui lòng kiểm tra kết nối và thử lại.' };
    if (error.status === 429) return { errors: {}, message: 'Bạn đã thao tác quá nhiều lần. Vui lòng chờ rồi thử lại.' };
    if (error.status === 403 && error.code.startsWith('CSRF_')) return { errors: {}, message: 'Yêu cầu bảo vệ phiên chưa hợp lệ. Vui lòng thử lại.' };
    if (error.status === 400) return { errors: {}, message: 'Thông tin đăng ký chưa hợp lệ. Vui lòng kiểm tra lại các trường.' };
    if (error.status === 404) return { errors: {}, message: 'Chức năng đăng ký hiện chưa sẵn sàng. Vui lòng thử lại sau.' };
  }
  return { errors: {}, message: 'Chưa thể xác nhận đăng ký thành công. Vui lòng thử lại sau.' };
}

// Synchronous guard covers rapid clicks and Enter before React re-renders.
export function createRegistrationSubmission(register = registerAccount, onPending: (pending: boolean) => void = () => {}) {
  let busy = false;
  let completed = false;
  return async (values: RegisterValues): Promise<RegistrationResult> => {
    if (busy || completed) return { kind: 'busy' };
    const errors = validateRegister(values);
    if (Object.keys(errors).length) return { kind: 'validation', errors };
    busy = true;
    onPending(true);
    try {
      const result = await register(values);
      completed = true;
      return { kind: 'success', message: result.message, redirectTo: '/dang-nhap?registered=success' };
    } catch (error) {
      return { kind: 'failure', ...registrationFailure(error) };
    } finally { busy = false; onPending(false); }
  };
}
