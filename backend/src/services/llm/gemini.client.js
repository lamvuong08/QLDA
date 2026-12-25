/**
 * QLDA-33: minimal Google Gemini client (REST generateContent), called from the backend only.
 * The API key travels in the x-goog-api-key header and never appears in errors or logs.
 * `fetcher` is injectable so tests run without network or a key.
 */
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export class LlmError extends Error {
  constructor(code, status = null) {
    super(code);
    this.name = 'LlmError';
    this.code = code;
    this.status = status;
  }
}

/** Gemini's Schema uses upper-case OpenAPI types (OBJECT, STRING...). */
export function toGeminiSchema(schema) {
  if (Array.isArray(schema)) return schema.map(toGeminiSchema);
  if (!schema || typeof schema !== 'object') return schema;
  return Object.fromEntries(Object.entries(schema).map(([key, value]) => [key,
    key === 'type' && typeof value === 'string' ? value.toUpperCase()
      : key === 'properties' ? Object.fromEntries(Object.entries(value).map(([name, item]) => [name, toGeminiSchema(item)]))
        : toGeminiSchema(value)]));
}

export function createGeminiClient({ apiKey, model, timeoutMs = 8000, fetcher = globalThis.fetch }) {
  if (!apiKey || !model) throw new Error('Gemini cần LLM_API_KEY và LLM_MODEL');
  const url = `${ENDPOINT}/${encodeURIComponent(model)}:generateContent`;

  return {
    model,
    /**
     * @param {{ system: string, messages: { role: 'user'|'model', text: string }[], schema?: object,
     *   maxOutputTokens?: number, temperature?: number }} request
     * @returns {Promise<{ text: string, usage: { input: number, output: number } }>}
     */
    async generate({ system, messages, schema, maxOutputTokens = 512, temperature = 0.2 }) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let response;
      try {
        response = await fetcher(url, {
          method: 'POST', signal: controller.signal,
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: messages.map(m => ({ role: m.role, parts: [{ text: m.text }] })),
            generationConfig: {
              temperature, maxOutputTokens,
              ...(schema ? { responseMimeType: 'application/json', responseSchema: toGeminiSchema(schema) } : {}),
            },
          }),
        });
      } catch {
        throw new LlmError(controller.signal.aborted ? 'LLM_TIMEOUT' : 'LLM_NETWORK');
      } finally { clearTimeout(timer); }
      if (!response.ok) throw new LlmError(response.status === 429 ? 'LLM_RATE_LIMITED' : 'LLM_HTTP_ERROR', response.status);
      const body = await response.json().catch(() => null);
      const candidate = body?.candidates?.[0];
      const text = (candidate?.content?.parts ?? []).map(part => part?.text ?? '').join('');
      const usage = { input: Number(body?.usageMetadata?.promptTokenCount) || 0, output: Number(body?.usageMetadata?.candidatesTokenCount) || 0 };
      if (body?.promptFeedback?.blockReason || candidate?.finishReason === 'SAFETY') throw Object.assign(new LlmError('LLM_BLOCKED'), { usage });
      if (!text) throw Object.assign(new LlmError('LLM_EMPTY'), { usage });
      return { text, usage };
    },
  };
}
