export type ProfileValues = { fullName: string; email: string; phone: string };
export type LoginValues = { email: string; password: string };
export type ForgotPasswordValues = { email: string };
export type ResetPasswordValues = { password: string; confirmPassword: string };
export type RegisterValues = ProfileValues & ResetPasswordValues;
export type FormErrors<T> = Partial<Record<keyof T, string>>;

export function normalizePhone(value: string) {
  return value.replace(/[\s().-]/g, '').replace(/^\+84/, '0');
}

function emailError(email: string) {
  if (!email.trim()) return 'Vui lòng nhập email.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Vui lòng nhập email hợp lệ.';
}

function accountEmailError(value: string) {
  const email = value.trim().toLowerCase();
  if (!email) return 'Vui lòng nhập email.';
  // Same syntax as the backend Zod email schema; profile/booking keep their original helper.
  if (email.length > 254 || !/^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/.test(email)) return 'Vui lòng nhập email hợp lệ, tối đa 254 ký tự.';
}

function passwordConfirmationErrors(values: ResetPasswordValues): FormErrors<ResetPasswordValues> {
  const errors: FormErrors<ResetPasswordValues> = {};
  if ([...values.password].length < 8 || !values.password.trim()) errors.password = 'Mật khẩu cần ít nhất 8 ký tự và không được toàn khoảng trắng.';
  else if (new TextEncoder().encode(values.password).length > 72) errors.password = 'Mật khẩu tối đa 72 byte UTF-8; ký tự có dấu có thể chiếm nhiều byte.';
  if (!values.confirmPassword) errors.confirmPassword = 'Vui lòng xác nhận mật khẩu.';
  else if (values.confirmPassword !== values.password) errors.confirmPassword = 'Mật khẩu xác nhận chưa khớp.';
  return errors;
}

export function validateProfile(values: ProfileValues): FormErrors<ProfileValues> {
  const errors: FormErrors<ProfileValues> = {};
  if (values.fullName.trim().length < 2) errors.fullName = 'Vui lòng nhập họ tên từ 2 ký tự.';
  const email = emailError(values.email);
  if (email) errors.email = email;
  if (!/^0\d{9}$/.test(normalizePhone(values.phone))) errors.phone = 'Nhập số điện thoại 10 chữ số hoặc bắt đầu bằng +84.';
  return errors;
}

export function validateLogin(values: LoginValues): FormErrors<LoginValues> {
  const errors: FormErrors<LoginValues> = {};
  const email = accountEmailError(values.email);
  if (email) errors.email = email;
  if (!values.password.length) errors.password = 'Vui lòng nhập mật khẩu.';
  else if (new TextEncoder().encode(values.password).length > 72) errors.password = 'Mật khẩu tối đa 72 byte UTF-8.';
  return errors;
}

export function validateForgotPassword(values: ForgotPasswordValues): FormErrors<ForgotPasswordValues> {
  const errors: FormErrors<ForgotPasswordValues> = {};
  const email = accountEmailError(values.email);
  if (email) errors.email = email;
  return errors;
}

export function validateResetPassword(values: ResetPasswordValues): FormErrors<ResetPasswordValues> {
  return passwordConfirmationErrors(values);
}

export function validateRegister(values: RegisterValues): FormErrors<RegisterValues> {
  const errors: FormErrors<RegisterValues> = {};
  if (!values.fullName.trim() || values.fullName.trim().length > 100) errors.fullName = 'Họ tên cần từ 1 đến 100 ký tự.';
  const email = accountEmailError(values.email);
  if (email) errors.email = email;
  if (!values.phone.trim()) errors.phone = 'Vui lòng nhập số điện thoại.';
  else if (!/^0[35789][0-9]{8}$/.test(normalizePhone(values.phone))) errors.phone = 'Nhập số di động 10 chữ số, đầu 03/05/07/08/09 hoặc +84 tương ứng.';
  return { ...errors, ...passwordConfirmationErrors(values) };
}
