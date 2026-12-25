import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import type { FaqDraft, FaqEntry, Interaction } from './adminChatbot.ts';

export type ChatbotSettings = { enabled: boolean; effectiveEnabled: boolean; limitVnd: number; effectiveLimitVnd: number; revision: number };
export type ChatbotUsage = { month: string; spentVnd: number; reservedVnd: number; requests: number; estimated: number };
export type AssistantSnapshot = ChatbotSettings & { faqs: FaqEntry[]; logs: Interaction[]; usage: ChatbotUsage };

const faqCategories = ['general', 'services', 'packages', 'booking', 'policies', 'payment'] as const;
const interactionStatuses = ['success', 'outside', 'error'] as const;
const pageLimit = 100;
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const invalid = () => new ApiError(200, 'INVALID_RESPONSE');
const nonnegative = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const integer = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;

function parseFaq(value: unknown): FaqEntry {
  const row = record(value);
  if (!row || !Number.isSafeInteger(row.id) || Number(row.id) < 1 || typeof row.question !== 'string' || !row.question.trim()
    || typeof row.answer !== 'string' || !row.answer.trim() || typeof row.visible !== 'boolean'
    || !faqCategories.includes(row.category as FaqEntry['category']) || typeof row.updatedAt !== 'string' || !Number.isFinite(Date.parse(row.updatedAt))) {
    throw invalid();
  }
  return { id: Number(row.id), question: row.question, answer: row.answer, visible: row.visible, category: row.category as FaqEntry['category'], updatedAt: row.updatedAt };
}

function parseInteraction(value: unknown): Interaction {
  const row = record(value);
  if (!row || typeof row.code !== 'string' || typeof row.time !== 'string' || !Number.isFinite(Date.parse(row.time))
    || typeof row.question !== 'string' || typeof row.reply !== 'string' || !interactionStatuses.includes(row.status as Interaction['status'])
    || (row.durationMs != null && !integer(row.durationMs)) || (row.errorMessage != null && typeof row.errorMessage !== 'string')) throw invalid();
  return {
    code: row.code, time: row.time, question: row.question, reply: row.reply, status: row.status as Interaction['status'],
    ...(row.durationMs == null ? {} : { durationMs: row.durationMs as number }),
    ...(row.errorMessage == null ? {} : { errorMessage: row.errorMessage as string }),
  };
}

function parseSettings(value: unknown): ChatbotSettings {
  const row = record(value);
  if (!row || typeof row.enabled !== 'boolean' || typeof row.effectiveEnabled !== 'boolean'
    || !integer(row.limitVnd) || !integer(row.effectiveLimitVnd) || !integer(row.revision)) throw invalid();
  return { enabled: row.enabled, effectiveEnabled: row.effectiveEnabled, limitVnd: row.limitVnd, effectiveLimitVnd: row.effectiveLimitVnd, revision: row.revision };
}

function parseUsage(value: unknown): ChatbotUsage {
  const row = record(value);
  if (!row || typeof row.month !== 'string' || !/^\d{4}-\d{2}$/.test(row.month) || !nonnegative(row.spentVnd)
    || !nonnegative(row.reservedVnd) || !integer(row.requests) || !integer(row.estimated)) throw invalid();
  return { month: row.month, spentVnd: row.spentVnd, reservedVnd: row.reservedVnd, requests: row.requests, estimated: row.estimated };
}

function pagePath(path: string, page: number) {
  return `${path}?${new URLSearchParams({ page: String(page), limit: String(pageLimit) })}`;
}

export function createAdminChatbotApi(request: ApiRequest = apiRequest) {
  async function listAll<T>(path: string, parseRow: (value: unknown) => T): Promise<T[]> {
    const rows: T[] = [];
    for (let page = 1; page <= 2147483647; page++) {
      const { body } = await request<unknown>(pagePath(path, page));
      if (!Array.isArray(body.data) || body.data.length > pageLimit) throw invalid();
      rows.push(...body.data.map(parseRow));
      if (body.data.length < pageLimit) return rows;
    }
    throw invalid();
  }

  async function load(): Promise<AssistantSnapshot> {
    const [faqs, logs, settingsResult, usageResult] = await Promise.all([
      listAll('/admin/faqs', parseFaq), listAll('/admin/chatbot/logs', parseInteraction),
      request<unknown>('/admin/chatbot/settings'), request<unknown>('/admin/chatbot/usage'),
    ]);
    return { faqs, logs, ...parseSettings(settingsResult.body.data), usage: parseUsage(usageResult.body.data) };
  }

  return {
    load,
    async saveFaq(draft: FaqDraft, id?: number) {
      const path = id === undefined ? '/admin/faqs' : `/admin/faqs/${id}`;
      const { body } = await request<unknown>(path, { method: id === undefined ? 'POST' : 'PATCH', body: draft });
      return parseFaq(body.data);
    },
    async setFaqVisibility(id: number, visible: boolean) {
      const { body } = await request<unknown>(`/admin/faqs/${id}`, { method: 'PATCH', body: { visible } });
      return parseFaq(body.data);
    },
    async setEnabled(enabled: boolean) {
      const { body } = await request<unknown>('/admin/chatbot/settings', { method: 'PATCH', body: { enabled } });
      return parseSettings(body.data);
    },
  };
}

export const adminChatbotApi = createAdminChatbotApi();

export function adminChatbotErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Chưa xử lý được yêu cầu. Vui lòng thử lại.';
  if (error.code.startsWith('CSRF_')) return 'Yêu cầu xác thực đã hết hiệu lực. Vui lòng thử lại.';
  if (error.code === 'TIMEOUT') return 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.';
  if (error.code === 'NETWORK_ERROR') return 'Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối và thử lại.';
  switch (error.status) {
    case 400: return 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.';
    case 401: return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 403: return 'Bạn không có quyền quản trị chatbot.';
    case 404: return 'Không tìm thấy câu hỏi thường gặp.';
    case 409: return 'Câu hỏi này đã tồn tại. Vui lòng kiểm tra lại.';
    default: return error.status >= 500 ? 'Hệ thống đang gặp lỗi. Vui lòng thử lại sau.' : 'Chưa xử lý được yêu cầu. Vui lòng thử lại.';
  }
}
