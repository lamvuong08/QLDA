import { TEMPLATES } from './templates.js';

/**
 * QLDA-25: deterministic checks before calling the model.
 * - normalizeQuestion: trims, removes control characters, caps at 500 chars (FE maxChatLength).
 * - screenQuestion: medical questions get the fixed refusal without a model call (cheaper, and the
 *   refusal is guaranteed). Empty input is rejected. Everything else goes to the model.
 */
export const MAX_QUESTION_LENGTH = 500;

export function normalizeQuestion(input) {
  return String(input ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2028\u2029\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_QUESTION_LENGTH);
}

/** Lowercase, no Vietnamese marks, đ -> d, punctuation -> spaces. */
export const fold = value => String(value).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();

// Clear medical intent only; words like "đau mỏi vai gáy" alone stay with the model (spa services mention them).
const MEDICAL_PATTERNS = [
  /\b(chan doan|ke don|don thuoc|uong thuoc|thuoc gi|dieu tri benh|chua benh|chua khoi)\b/,
  /\b(benh (gi|ly|nen|co nen|tim|tieu duong|huyet ap|ung thu|da lieu|truyen nhiem))\b/,
  /\b(mang thai|co thai|bau|cho con bu|sau sinh)\b/,
  /\b(chong chi dinh|di ung thuoc|tac dung phu|trieu chung|nhiem trung|viem da)\b/,
  /\b(bac si|y khoa|y te)\b/,
];

export function isMedicalQuestion(question) {
  const text = ` ${fold(question)} `;
  return MEDICAL_PATTERNS.some(pattern => pattern.test(text));
}

/** @returns {{ action: 'reject' } | { action: 'reply', reply: object } | { action: 'ask', question: string }} */
export function screenQuestion(input) {
  const question = normalizeQuestion(input);
  if (!question) return { action: 'reject' };
  if (isMedicalQuestion(question)) {
    return { action: 'reply', question, reply: { kind: 'medical', answer: TEMPLATES.medical, faq_ids: [], service_ids: [], package_ids: [] } };
  }
  return { action: 'ask', question };
}
