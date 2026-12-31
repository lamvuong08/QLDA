import { spaNow } from '../booking/model.ts';

export const faqCategories = {
  general: 'Thông tin chung', services: 'Dịch vụ', packages: 'Gói liệu trình',
  booking: 'Đặt lịch', policies: 'Chính sách', payment: 'Thanh toán tại quầy',
};
export const logStatuses = { success: 'Thành công', outside: 'Ngoài phạm vi', error: 'Lỗi phản hồi' };

export type FaqDraft = { category: string; question: string; answer: string; visible: boolean };
export type FaqEntry = FaqDraft & { id: number; updatedAt: string; category: keyof typeof faqCategories };
export type Interaction = {
  code: string; time: string; question: string; reply: string; status: keyof typeof logStatuses;
  durationMs?: number; errorMessage?: string;
};
type FaqErrors = Partial<Record<'category' | 'question' | 'answer', string>>;
export const defaultFaqFilters = { query: '', category: '', visible: '' };
export const defaultLogFilters = { query: '', status: '', from: '', to: '' };
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  .replace(/đ/g, 'd').trim().replace(/\s+/g, ' ');

export function validateFaq(draft: FaqDraft, entries: readonly FaqEntry[], id?: number) {
  const errors: FaqErrors = {};
  const question = draft.question.trim();
  const answer = draft.answer.trim();
  if (!Object.hasOwn(faqCategories, draft.category)) errors.category = 'Chọn danh mục.';
  if (!question) errors.question = 'Nhập câu hỏi.';
  else if (entries.some(entry => entry.id !== id && normalize(entry.question) === normalize(question))) {
    errors.question = 'Câu hỏi này đã tồn tại.';
  }
  if (!answer) errors.answer = 'Nhập câu trả lời.';
  return { errors, values: { ...draft, question, answer, category: draft.category as FaqEntry['category'] } };
}

export function filterFaqs(entries: readonly FaqEntry[], filters: typeof defaultFaqFilters) {
  const query = normalize(filters.query);
  return entries.filter(entry =>
    (!filters.category || entry.category === filters.category) &&
    (!filters.visible || entry.visible === (filters.visible === 'shown')) &&
    (normalize(entry.question).includes(query) || normalize(entry.answer).includes(query))
  ).sort((first, second) => second.updatedAt.localeCompare(first.updatedAt) || second.id - first.id);
}

export function filterInteractions(entries: readonly Interaction[], filters: typeof defaultLogFilters) {
  const query = normalize(filters.query);
  return entries.filter(entry => {
    const date = spaNow(new Date(entry.time)).date;
    return (!filters.status || entry.status === filters.status) && (!filters.from || date >= filters.from) &&
      (!filters.to || date <= filters.to) && [entry.code, entry.question, entry.reply].some(value => normalize(value).includes(query));
  }).sort((first, second) => Date.parse(second.time) - Date.parse(first.time));
}

export const rowsPerPage = 5;
export function paginate<T>(entries: readonly T[], requestedPage: number) {
  const page = Math.max(1, Math.min(requestedPage, Math.ceil(entries.length / rowsPerPage)));
  const offset = (page - 1) * rowsPerPage;
  return { page, offset, rows: entries.slice(offset, offset + rowsPerPage), total: entries.length };
}

const vietnamTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh', hourCycle: 'h23',
});
export const formatInteractionTime = (value: string) => vietnamTime.format(new Date(value));

export function formatUsageMonth(month: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(month.trim());
  return match ? `${match[2]}/${match[1]}` : month;
}
