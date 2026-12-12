import { z } from 'zod';
const text = max => z.string().trim().min(1).max(max);
const email = z.string().trim().toLowerCase().max(254).email();
// Policy: 8+ Unicode characters, <=72 UTF-8 bytes, no silent bcrypt truncation.
export const password = z.string().refine(v => [...v].length >= 8 && Buffer.byteLength(v, 'utf8') <= 72, 'Mật khẩu cần ít nhất 8 ký tự và tối đa 72 byte UTF-8');
const phone = z.string().trim().regex(/^\+?[0-9]{9,15}$/);
// Registration policy only; profile validation and existing login credentials stay unchanged.
const registerPhone = z.string().transform(v => v.replace(/[\s().-]/g, '').replace(/^\+84/, '0'))
  .pipe(z.string().regex(/^0[35789][0-9]{8}$/, 'Số di động cần 10 chữ số, đầu 03/05/07/08/09 hoặc +84 tương ứng'));
const registerPassword = password.refine(v => v.trim().length > 0, 'Mật khẩu không được toàn khoảng trắng');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
  const parsed = new Date(`${v}T00:00:00Z`);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === v && v >= '1000-01-01' && v <= today;
});
const loginPassword = z.string().min(1).refine(v => Buffer.byteLength(v) <= 72);
const avatar = z.string().url().max(500).refine(v => ['http:', 'https:'].includes(new URL(v).protocol));
export const registerSchema = z.object({ email, password: registerPassword, ho_ten: text(100), sdt: registerPhone }).strict();
export const loginSchema = z.object({ email, password: loginPassword }).strict();
export const forgotSchema = z.object({ email }).strict();
export const resetSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), password }).strict();
export const changeSchema = z.object({ current_password: loginPassword, new_password: password }).strict();
export const profileSchema = z.object({
  ho_ten: text(100).optional(), sdt: phone.nullable().optional(), avatar: avatar.nullable().optional(),
  ngay_sinh: date.nullable().optional(), gioi_tinh: z.enum(['NAM', 'NU', 'KHAC', 'KHONG_TIET_LO']).nullable().optional(),
  dia_chi: text(255).nullable().optional(), loai_da: text(50).nullable().optional(), ghi_chu_suc_khoe: text(2000).nullable().optional(),
}).strict().refine(v => Object.keys(v).length > 0);
