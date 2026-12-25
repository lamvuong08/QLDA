import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import type { ChatHistoryTurn, ChatPackage, ChatReply, ChatService, ChatTurn } from './chatbotModel.ts';

type ChatApiResponse = {
  kind: 'answer' | 'outside' | 'medical' | 'handoff';
  answer: string;
  services: unknown[];
  packages: unknown[];
};

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const positiveId = (value: unknown) => Number.isSafeInteger(Number(value)) && Number(value) > 0;
const money = (value: unknown) => {
  const amount = typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN;
  return Number.isFinite(amount) && amount >= 0 ? new Intl.NumberFormat('vi-VN').format(amount) + ' ₫' : null;
};

function parseService(value: unknown): ChatService {
  const row = record(value);
  const price = money(row?.don_gia);
  if (!row || !positiveId(row.dichvu_id) || typeof row.ten_dich_vu !== 'string' || !row.ten_dich_vu.trim()
    || typeof row.ten_danh_muc !== 'string' || !Number.isSafeInteger(row.thoi_luong) || Number(row.thoi_luong) < 1 || !price) {
    throw new ApiError(200, 'INVALID_RESPONSE');
  }
  return { id: String(row.dichvu_id), title: row.ten_dich_vu, categoryLabel: row.ten_danh_muc, duration: Number(row.thoi_luong), price };
}

function parsePackage(value: unknown): ChatPackage {
  const row = record(value);
  const price = money(row?.don_gia);
  if (!row || !positiveId(row.goi_id) || typeof row.ten_goi !== 'string' || !row.ten_goi.trim() || !price
    || !Number.isSafeInteger(row.so_buoi) || Number(row.so_buoi) < 1
    || (row.thoi_han_ngay !== null && (!Number.isSafeInteger(row.thoi_han_ngay) || Number(row.thoi_han_ngay) < 1))) {
    throw new ApiError(200, 'INVALID_RESPONSE');
  }
  return {
    id: String(row.goi_id), title: row.ten_goi, price, sessions: Number(row.so_buoi),
    validityDays: row.thoi_han_ngay === null ? null : Number(row.thoi_han_ngay),
  };
}

export async function getChatReply(message: string, history: ChatHistoryTurn[], signal: AbortSignal, request: ApiRequest = apiRequest): Promise<ChatReply> {
  const recentHistory = history.slice(-8).map(turn => ({ role: turn.role, text: turn.text.slice(0, 1000) }));
  const { body } = await request<ChatApiResponse>('/chat', {
    method: 'POST', body: { message, ...(recentHistory.length ? { history: recentHistory } : {}) }, signal,
  });
  const data = record(body.data);
  if (!data || !['answer', 'outside', 'medical', 'handoff'].includes(String(data.kind))
    || typeof data.answer !== 'string' || !data.answer.trim()
    || (data.services != null && !Array.isArray(data.services))
    || (data.packages != null && !Array.isArray(data.packages))) throw new ApiError(200, 'INVALID_RESPONSE');
  const kind = data.kind as ChatApiResponse['kind'];
  return {
    kind,
    text: data.answer,
    services: (data.services ?? []).map(parseService),
    packages: (data.packages ?? []).map(parsePackage),
  };
}

export function chatErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Xin lỗi, mình chưa thể phản hồi vào lúc này. Bạn vui lòng thử lại sau.';
  if (error.code === 'RATE_LIMITED') return 'Bạn gửi hơi nhanh. Vui lòng chờ một chút rồi thử lại nhé.';
  if (error.code === 'TIMEOUT') return 'Trợ lý phản hồi quá lâu. Vui lòng thử lại sau nhé.';
  if (error.code === 'CHATBOT_DISABLED' || error.code === 'CHATBOT_BUDGET_EXCEEDED' || error.code === 'CHATBOT_UNAVAILABLE'
    || error.code === 'NETWORK_ERROR' || error.code === 'INVALID_RESPONSE' || error.status >= 500) {
    return 'Xin lỗi, mình chưa thể phản hồi vào lúc này. Bạn vui lòng thử lại sau.';
  }
  if (error.code === 'VALIDATION_ERROR') return 'Mình chưa thể xử lý câu hỏi này. Bạn vui lòng viết ngắn gọn hơn rồi thử lại nhé.';
  return 'Đã có lỗi khi gửi câu hỏi. Bạn vui lòng thử lại nhé.';
}

export type { ChatHistoryTurn, ChatTurn };
export const chatbotAvailable = true;
