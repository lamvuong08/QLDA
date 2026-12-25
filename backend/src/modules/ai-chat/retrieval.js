import { fold } from './guard.js';

/**
 * QLDA-33 (RAG): lexical retrieval over approved FAQ rows and the on-sale catalog.
 * Small data set (tens of FAQs), so keyword scoring on accent-folded words is enough and needs no
 * embedding service: question words, `tu_khoa` and topic weigh more than the answer body.
 */
const STOP_WORDS = new Set(('la co khong toi minh ban cho hoi xin chao ve va voi cua the nao nhu gi duoc o tai thi '
  + 'nhe a ah oi vay sao bao nhieu nao mot cac nhung de can muon biet giup lam di den').split(' '));

export function terms(text) {
  return fold(text).split(' ').filter(word => word.length > 1 && !STOP_WORDS.has(word));
}

function bigrams(words) {
  const out = new Set();
  for (let i = 0; i < words.length - 1; i++) out.add(`${words[i]} ${words[i + 1]}`);
  return out;
}

/** Score of one document field set against the question words (weights per field). */
function score(questionWords, questionPairs, fields, { strict = false } = {}) {
  let total = 0;
  const matched = new Set();
  let pairHit = false;
  for (const [text, weight] of fields) {
    if (!text) continue;
    const words = terms(text);
    const set = new Set(words);
    for (const word of new Set(questionWords)) if (set.has(word)) { total += weight; matched.add(word); }
    for (const pair of bigrams(words)) if (questionPairs.has(pair)) { total += weight; pairHit = true; }
  }
  // strict (FAQ): one coincidental word ("thời" in "thời tiết" vs "thời hạn") is not enough —
  // need two different question words or a matching two-word phrase.
  return strict && matched.size < 2 && !pairHit ? 0 : total;
}

const top = (items, limit) => items.filter(item => item.score > 0).sort((a, b) => b.score - a.score || a.id - b.id).slice(0, limit).map(item => item.row);

// Generic catalog questions ("có dịch vụ gì", "bảng giá") list the catalog even without a name match.
const GENERIC_SERVICES = /\b(dich vu|bang gia|gia|bao nhieu tien|thoi luong)\b/;
const GENERIC_PACKAGES = /\b(goi|lieu trinh)\b/;

/**
 * @param {string} question normalized question
 * @param {{ faqs: object[], services: object[], packages: object[] }} knowledge
 * @returns {{ faqs: object[], services: object[], packages: object[] }}
 */
export function retrieve(question, { faqs = [], services = [], packages = [] }, limits = { faqs: 5, services: 8, packages: 5 }) {
  let words = terms(question);
  // "gội đầu" and "gói" both fold to "goi": drop "goi" when every occurrence is part of "goi dau".
  const folded0 = ` ${fold(question)} `;
  if ((folded0.match(/ goi /g) ?? []).length === (folded0.match(/ goi dau /g) ?? []).length) words = words.filter(word => word !== 'goi');
  const pairs = bigrams(words);
  const folded = folded0;
  const faqHits = top(faqs.map(row => ({ row, id: row.faq_id, score: score(words, pairs, [[row.cau_hoi, 3], [row.tu_khoa, 3], [row.chu_de, 1], [row.cau_tra_loi, 1]], { strict: true }) })), limits.faqs);
  let serviceHits = top(services.map(row => ({ row, id: row.dichvu_id, score: score(words, pairs, [[row.ten_dich_vu, 4], [row.ten_danh_muc, 2], [row.mo_ta_ngan, 1]]) })), limits.services);
  let packageHits = top(packages.map(row => ({ row, id: row.goi_id, score: score(words, pairs, [[row.ten_goi, 4], [row.ten_dich_vu, 2], [row.mo_ta, 1]]) })), limits.packages);
  if (!serviceHits.length && GENERIC_SERVICES.test(folded)) serviceHits = services.slice(0, limits.services);
  // "gội đầu" folds to "goi dau": only treat "goi" as package when it is not followed by "dau".
  if (!packageHits.length && GENERIC_PACKAGES.test(folded.replace(/goi dau/g, ' '))) packageHits = packages.slice(0, limits.packages);
  return { faqs: faqHits, services: serviceHits, packages: packageHits };
}
