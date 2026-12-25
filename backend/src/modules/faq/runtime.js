import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { runInTransaction } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';
import { createControls } from './controls.js';

const contact = 'Vui lòng liên hệ nhân viên An Mộc Spa để được hỗ trợ.';
const mask = text => text
  .replace(/[^\s@]+@[^\s@]+/gu, '[email]')
  .replace(/(?:\+?\d[ .()-]*){7,}/gu, '[số]')
  .replace(/(?:password|mật khẩu|token|api[_ ]?key|bearer|otp)\s*[:=]?\s*.+/giu, '[bí mật]');

async function logTurn(pool, question, reply, error, duration) {
  // The public QLDA-33 contract carries no authenticated session ID. One closed anonymous turn per pair.
  await runInTransaction(pool, async db => {
    const [session] = await db.execute(`INSERT INTO phien_chat (guest_token_hash,tieu_de,trang_thai)
      VALUES (SHA2(?,256),'QLDA-26','CLOSED')`, [randomUUID()]);
    const code = error ? (error instanceof AppError ? error.code : 'CHATBOT_UNAVAILABLE') : null;
    await db.execute(`INSERT INTO tin_nhan
      (phien_id,nguoi_gui,noi_dung,ngoai_pham_vi,thoi_gian_phan_hoi_ms,trang_thai,ma_loi)
      VALUES (?,'USER',?,0,NULL,'OK',NULL),(?,'AI',?,?,?,?,?)`,
    [session.insertId, reply?.kind === 'medical' ? '[Nội dung sức khỏe]' : mask(question), session.insertId, mask(reply?.answer ?? contact),
      Number(['outside', 'medical', 'handoff'].includes(reply?.kind)), duration, code ? 'ERROR' : 'OK', code]);
  });
}

export function manageChat({ pool, controls, build, llm, clock = Date.now, logger = console }) {
  const cache = new Map();
  return {
    async ask({ message, history = [] }) {
      const started = clock();
      let reply, failure, providerFailure;
      try {
        const state = await controls.settings();
        if (!state.effectiveEnabled) throw new AppError(503, 'CHATBOT_DISABLED', 'Chatbot đang tắt. ' + contact);
        const key = state.revision + ':' + message.trim();
        const cached = !history.length && cache.get(key);
        if (cached && cached.until > started) {
          reply = { ...cached.reply, source: 'cache', response_ms: 0 };
          return reply;
        }
        // Per-turn wrapper preserves QLDA-33 guard and RAG. Only paid calls reserve budget.
        const provider = {
          model: llm.model,
          async generate(input) {
            let ticket;
            try {
              const bytes = Buffer.byteLength(JSON.stringify(input));
              ticket = await controls.reserve(bytes, input.maxOutputTokens, state.revision);
            } catch (error) {
              providerFailure = error;
              throw error;
            }
            let tokens;
            try {
              const result = await llm.generate(input);
              tokens = result.usage;
              return result;
            } catch (error) {
              tokens = error.usage;
              throw error;
            } finally {
              await controls.settle(ticket, tokens);
            }
          },
        };
        let publicQuestion = false;
        const service = build(provider, knowledge => {
          publicQuestion = knowledge.faqs.some(row => row.cau_hoi.trim() === message.trim());
        });
        const result = await service.ask({ message, history });
        if (result.kind === 'outside' && !result.answer.includes('nhân viên')) result.answer += ' ' + contact;
        reply = result;
        // Only exact public FAQ turns, with no history or catalog prices. Never cache usage or personal text.
        if (publicQuestion && !history.length && result.kind === 'answer' && result.faq_ids?.length &&
            !result.services?.length && !result.packages?.length && mask(message) === message &&
            mask(result.answer) === result.answer) {
          const { usage, ...safe } = result;
          if (cache.size >= 100) cache.delete(cache.keys().next().value);
          cache.set(key, { reply: safe, until: clock() + 60000 });
        }
        return reply;
      } catch (error) {
        failure = providerFailure ?? error;
        if (failure instanceof AppError && failure.code === 'CHATBOT_UNAVAILABLE') {
          throw new AppError(503, failure.code, 'Trợ lý tạm thời chưa phản hồi. ' + contact);
        }
        throw failure;
      } finally {
        try { await logTurn(pool, message, reply, failure, Math.max(0, clock() - started)); }
        catch { logger.error('[Chatbot] CHAT_LOG_FAILED'); }
      }
    },
  };
}

// The QLDA-33 branch owns the public route, provider, guards and retrieval.
export async function createChatRuntime({ pool, database, env = process.env, provider }) {
  if (!existsSync(new URL('../ai-chat/ai-chat.service.js', import.meta.url))) {
    return { chatbotControls: createControls(pool, database, { enabled: false, spendingLimitVnd: Number(env.LLM_SPENDING_LIMIT_VND) || 0 }) };
  }
  const { loadChatConfig } = await import('../ai-chat/ai-chat.config.js');
  const { createChatService } = await import('../ai-chat/ai-chat.service.js');
  const { createChatRepository } = await import('../ai-chat/ai-chat.repository.js');
  const { createGeminiClient } = await import('../../services/llm/gemini.client.js');
  const config = loadChatConfig(env);
  const controls = createControls(pool, database, config);
  const llm = provider ?? (config.enabled ? createGeminiClient(config) : null);
  const service = manageChat({
    pool, controls, llm,
    build(client, inspect) {
      const source = createChatRepository(pool);
      return createChatService({
        repository: { async knowledge() { const data = await source.knowledge(); inspect(data); return data; } },
        llm: client, enabled: config.enabled, maxOutputTokens: config.maxOutputTokens,
        // The durable reservation in generate replaces the process-local guard.
        budget: { allows: () => true, record() {} },
      });
    },
  });
  return { chatbotControls: controls, chat: { config: { rateLimitPerMinute: config.rateLimitPerMinute }, service } };
}
