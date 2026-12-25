import { AppError } from '../../utils/AppError.js';
import { LlmError } from '../../services/llm/gemini.client.js';
import { screenQuestion } from './guard.js';
import { buildChatPrompt, parseModelReply, PROMPT_VERSION, REPLY_SCHEMA } from './prompt.js';
import { retrieve } from './retrieval.js';
import { estimateTokens } from './budget.js';
import { TEMPLATES } from './templates.js';

const disabled = () => new AppError(503, 'CHATBOT_DISABLED', 'Trợ lý tự động đang tạm tắt. Bạn vui lòng liên hệ nhân viên An Mộc Spa.');
const unavailable = () => new AppError(503, 'CHATBOT_UNAVAILABLE', 'Xin lỗi, mình chưa thể phản hồi vào lúc này. Bạn vui lòng thử lại sau.');

/**
 * QLDA-33: one chat turn — guard (QLDA-25) → RAG retrieval → spending check → Gemini → safe parse.
 * The reply carries only IDs that were in this turn's context, plus their catalog rows for FE buttons/cards.
 */
export function createChatService({ repository, llm, budget, enabled, maxOutputTokens = 512, clock = Date.now, logger = console }) {
  return {
    async ask({ message, history = [] }) {
      const started = clock();
      const screened = screenQuestion(message);
      if (screened.action === 'reject') throw new AppError(400, 'VALIDATION_ERROR', 'Vui lòng nhập câu hỏi');
      if (!enabled || !llm) throw disabled();
      const finish = (reply, extra = {}) => ({ ...reply, prompt_version: PROMPT_VERSION, response_ms: clock() - started, ...extra });
      if (screened.action === 'reply') return finish({ ...screened.reply, services: [], packages: [] }, { source: 'guard' });

      const knowledge = await repository.knowledge();
      const context = retrieve(screened.question, knowledge);
      const prompt = buildChatPrompt({ question: screened.question, ...context, history });
      const inputEstimate = estimateTokens(prompt.system) + prompt.messages.reduce((n, m) => n + estimateTokens(m.text), 0);
      if (!budget.allows(inputEstimate, maxOutputTokens)) {
        logger.error('[Chatbot] Đã chạm giới hạn chi tiêu LLM tháng này.');
        throw new AppError(503, 'CHATBOT_BUDGET_EXCEEDED', 'Trợ lý tự động tạm ngừng do đã đạt giới hạn sử dụng. Bạn vui lòng liên hệ nhân viên An Mộc Spa.');
      }

      let result;
      try {
        result = await llm.generate({ system: prompt.system, messages: prompt.messages, schema: REPLY_SCHEMA, maxOutputTokens });
      } catch (error) {
        if (error?.usage) budget.record(error.usage);
        // Code only: never the API key, the prompt or the customer's question.
        logger.error(`[Chatbot] Gọi mô hình thất bại (${error instanceof LlmError ? error.code : 'LLM_ERROR'}).`);
        throw unavailable();
      }
      budget.record(result.usage);
      const allowed = { faqs: context.faqs.map(f => f.faq_id), services: context.services.map(s => s.dichvu_id), packages: context.packages.map(p => p.goi_id) };
      const { valid, ...reply } = parseModelReply(result.text, allowed);
      if (!valid) logger.error('[Chatbot] Mô hình trả sai định dạng, dùng câu trả lời chuyển nhân viên.');
      return finish({
        ...reply,
        services: context.services.filter(s => reply.service_ids.includes(s.dichvu_id))
          .map(({ dichvu_id, ten_dich_vu, don_gia, thoi_luong, ten_danh_muc }) => ({ dichvu_id, ten_dich_vu, don_gia, thoi_luong, ten_danh_muc })),
        packages: context.packages.filter(p => reply.package_ids.includes(p.goi_id))
          .map(({ goi_id, ten_goi, don_gia, so_buoi, thoi_han_ngay, dichvu_id }) => ({ goi_id, ten_goi, don_gia, so_buoi, thoi_han_ngay, dichvu_id })),
      }, { source: 'llm', model: llm.model, usage: result.usage });
    },
  };
}

export { TEMPLATES };
