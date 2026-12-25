import { z } from 'zod';

/**
 * QLDA-33 chatbot settings, read from backend/.env (already loaded by config/env.js).
 * Off unless CHATBOT_ENABLED=true AND LLM_API_KEY is set. Default prices are estimates for a Gemini
 * Flash-Lite-class model (gemini-2.5-flash is closed to new API keys since late 2026); set them from the current price list.
 */
export function loadChatConfig(env = process.env) {
  const result = z.object({
    CHATBOT_ENABLED: z.enum(['true', 'false']).default('false'),
    LLM_API_KEY: z.string().trim().optional(),
    LLM_MODEL: z.string().trim().regex(/^[a-z0-9.\-]+$/).default('gemini-3.5-flash-lite'),
    LLM_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
    LLM_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(64).max(2048).default(512),
    LLM_SPENDING_LIMIT_VND: z.coerce.number().min(0).default(0),
    LLM_PRICE_INPUT_VND_PER_1M: z.coerce.number().min(0).default(8000),
    LLM_PRICE_OUTPUT_VND_PER_1M: z.coerce.number().min(0).default(65000),
    CHAT_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(600).default(20),
  }).safeParse(Object.fromEntries(Object.entries(env).map(([k, v]) => [k, v === '' ? undefined : v])));
  if (!result.success) throw new Error(`Cấu hình chatbot chưa hợp lệ: ${[...new Set(result.error.issues.map(i => i.path.join('.')))].join(', ')}. Xem backend/.env.example.`);
  const v = result.data;
  return {
    enabled: v.CHATBOT_ENABLED === 'true' && Boolean(v.LLM_API_KEY),
    apiKey: v.LLM_API_KEY || '', model: v.LLM_MODEL, timeoutMs: v.LLM_TIMEOUT_MS, maxOutputTokens: v.LLM_MAX_OUTPUT_TOKENS,
    spendingLimitVnd: v.LLM_SPENDING_LIMIT_VND, inputPricePer1M: v.LLM_PRICE_INPUT_VND_PER_1M, outputPricePer1M: v.LLM_PRICE_OUTPUT_VND_PER_1M,
    rateLimitPerMinute: v.CHAT_RATE_LIMIT_PER_MINUTE,
  };
}
