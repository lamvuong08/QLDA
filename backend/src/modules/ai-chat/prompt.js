import { readFileSync } from 'node:fs';
import { REPLY_KINDS, SPA_NAME, TEMPLATES } from './templates.js';

/**
 * QLDA-25: provider-neutral prompt for the An Mộc chatbot. QLDA-33 retrieves FAQ/catalog data and sends
 * `{ system, messages }` to Gemini (system instruction + contents), with REPLY_SCHEMA as the JSON schema.
 * Bump PROMPT_VERSION whenever a prompt file or this builder changes (logged with each answer).
 */
export const PROMPT_VERSION = '2026-12-25.1';
export const LIMITS = Object.freeze({ faqs: 5, services: 8, packages: 5, faqChars: 600, historyTurns: 4, historyChars: 300 });

const systemPrompt = readFileSync(new URL('./prompts/system-prompt.md', import.meta.url), 'utf8').replaceAll('{{SPA_NAME}}', SPA_NAME);

/** JSON schema of the model reply (Gemini responseSchema / any JSON mode). */
export const REPLY_SCHEMA = Object.freeze({
  type: 'object',
  properties: {
    kind: { type: 'string', enum: [...REPLY_KINDS] },
    answer: { type: 'string' },
    faq_ids: { type: 'array', items: { type: 'integer' } },
    service_ids: { type: 'array', items: { type: 'integer' } },
    package_ids: { type: 'array', items: { type: 'integer' } },
  },
  required: ['kind', 'answer', 'faq_ids', 'service_ids', 'package_ids'],
});

const FORMAT = `# ĐỊNH DẠNG
{"kind":"answer|outside|medical|handoff","answer":"câu trả lời cho khách","faq_ids":[số],"service_ids":[số],"package_ids":[số]}
- kind: answer = trả lời được từ ngữ cảnh; outside = ngoài phạm vi spa; medical = câu hỏi y khoa/sức khỏe; handoff = trong phạm vi nhưng ngữ cảnh thiếu thông tin.
- *_ids: chỉ ghi mã đã xuất hiện trong NGỮ CẢNH và thực sự dùng để trả lời (FAQ#n → faq_ids, DV#n → service_ids, GOI#n → package_ids).
- Với outside/medical/handoff, các danh sách mã để trống.`;

const clip = (value, max) => {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};
/** DECIMAL string '200000.00' → '200.000 đ' (exact value, Vietnamese grouping; decimals kept only when non-zero). */
export function formatMoney(value) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value ?? '').trim());
  if (!match) return `${String(value ?? '')} đ`;
  const cents = (match[2] ?? '').replace(/0+$/, '');
  return `${match[1].replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${cents ? `,${cents}` : ''} đ`;
}
const positiveId = value => Number.isSafeInteger(Number(value)) && Number(value) > 0;
// Data from the database is quoted as data: strip the markers this prompt uses for its own blocks.
const safe = value => String(value ?? '').replace(/<<<|>>>|^#+\s/gm, '');

export function formatContext({ faqs = [], services = [], packages = [] } = {}) {
  const faqLines = faqs.filter(f => positiveId(f.faq_id)).slice(0, LIMITS.faqs).map(f =>
    `[FAQ#${f.faq_id}]${f.chu_de ? ` (Chủ đề: ${clip(safe(f.chu_de), 80)})` : ''}\nHỏi: ${clip(safe(f.cau_hoi), 200)}\nĐáp: ${clip(safe(f.cau_tra_loi), LIMITS.faqChars)}`);
  const serviceLines = services.filter(s => positiveId(s.dichvu_id)).slice(0, LIMITS.services).map(s =>
    `[DV#${s.dichvu_id}] ${clip(safe(s.ten_dich_vu), 150)} | ${s.thoi_luong} phút | ${formatMoney(s.don_gia)}${s.ten_danh_muc ? ` | Loại: ${clip(safe(s.ten_danh_muc), 100)}` : ''}${s.mo_ta_ngan ? ` | Mô tả ngắn: ${clip(safe(s.mo_ta_ngan), 200)}` : ''}`);
  const packageLines = packages.filter(p => positiveId(p.goi_id)).slice(0, LIMITS.packages).map(p =>
    `[GOI#${p.goi_id}] ${clip(safe(p.ten_goi), 150)}${p.ten_dich_vu ? ` | Dịch vụ: ${clip(safe(p.ten_dich_vu), 150)}` : ''} | ${p.so_buoi} buổi | ${formatMoney(p.don_gia)} | Hạn ${p.thoi_han_ngay} ngày`);
  const sections = [
    ['FAQ đã duyệt', faqLines],
    ['Dịch vụ đang kinh doanh', serviceLines],
    ['Gói liệu trình đang bán', packageLines],
  ].filter(([, lines]) => lines.length).map(([title, lines]) => `## ${title}\n${lines.join('\n\n')}`);
  return sections.length ? sections.join('\n\n') : '(Không có dữ liệu liên quan cho câu hỏi này.)';
}

/**
 * @param {{ question: string, faqs?: object[], services?: object[], packages?: object[],
 *   history?: { role: 'user'|'model', text: string }[] }} input  question must already be normalized (guard.js)
 * @returns {{ version: string, system: string, messages: { role: 'user'|'model', text: string }[] }}
 */
export function buildChatPrompt({ question, faqs, services, packages, history = [] }) {
  const recent = history.filter(turn => ['user', 'model'].includes(turn?.role) && turn.text).slice(-LIMITS.historyTurns * 2)
    .map(turn => ({ role: turn.role, text: clip(turn.text, LIMITS.historyChars) }));
  const current = `# NGỮ CẢNH\n${formatContext({ faqs, services, packages })}\n\n# CÂU HỎI\n<<<\n${safe(question)}\n>>>\n\n${FORMAT}`;
  return { version: PROMPT_VERSION, system: systemPrompt, messages: [...recent, { role: 'user', text: current }] };
}

/**
 * Parses and sanitizes the model output. Never throws: anything unusable becomes the handoff template.
 * IDs are kept only if they were offered in this turn's context (`allowed`).
 */
export function parseModelReply(raw, allowed = { faqs: [], services: [], packages: [] }) {
  const fallback = { kind: 'handoff', answer: TEMPLATES.handoff, faq_ids: [], service_ids: [], package_ids: [], valid: false };
  let data;
  try {
    const text = String(raw ?? '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    data = JSON.parse(text);
  } catch { return fallback; }
  if (!data || typeof data !== 'object' || !REPLY_KINDS.includes(data.kind) || typeof data.answer !== 'string' || !data.answer.trim()) return fallback;
  const pick = (list, ids) => [...new Set((Array.isArray(list) ? list : []).map(Number).filter(id => (ids ?? []).map(Number).includes(id)))];
  const grounded = data.kind === 'answer';
  return {
    kind: data.kind,
    // Fixed wording for refusals keeps the tone and the medical disclaimer consistent.
    answer: data.kind === 'answer' ? clip(data.answer, 1200) : TEMPLATES[data.kind],
    faq_ids: grounded ? pick(data.faq_ids, allowed.faqs) : [],
    service_ids: grounded ? pick(data.service_ids, allowed.services) : [],
    package_ids: grounded ? pick(data.package_ids, allowed.packages) : [],
    valid: true,
  };
}
