export type ProfileValues = { fullName: string; email: string; phone: string };
export type LoginValues = { email: string; password: string };
export type RegisterValues = ProfileValues & { password: string; confirmPassword: string };
export type FormErrors<T> = Partial<Record<keyof T, string>>;

export function normalizePhone(value: string) {
  return value.replace(/[\s().-]/g, '').replace(/^\+84/, '0');
}

function emailError(email: string) {
  if (!email.trim()) return 'Vui lòng nhập email.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Vui lòng nhập email hợp lệ.';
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
  const email = emailError(values.email);
  if (email) errors.email = email;
  if (!values.password.trim()) errors.password = 'Vui lòng nhập mật khẩu.';
  return errors;
}

export function validateRegister(values: RegisterValues): FormErrors<RegisterValues> {
  const errors: FormErrors<RegisterValues> = validateProfile(values);
  if (values.password.length < 8 || !values.password.trim()) errors.password = 'Mật khẩu cần ít nhất 8 ký tự.';
  if (!values.confirmPassword) errors.confirmPassword = 'Vui lòng xác nhận mật khẩu.';
  else if (values.confirmPassword !== values.password) errors.confirmPassword = 'Mật khẩu xác nhận chưa khớp.';
  return errors;
}

