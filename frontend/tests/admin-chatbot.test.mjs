import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccess, loginDestination } from '../src/features/auth/authorization.ts';
import { adminChatbotPath } from '../src/features/admin-chatbot/routes.ts';
import { createAdminChatbotDemo } from '../src/features/admin-chatbot/adminChatbotDemo.ts';
import { defaultFaqFilters, defaultLogFilters, filterFaqs, filterInteractions, formatUsageMonth, paginate, validateFaq } from '../src/features/admin-chatbot/adminChatbot.ts';

const now = () => Date.parse('2026-12-22T07:30:00Z');
const createDemo = () => createAdminChatbotDemo(async () => {}, now);
const newFaq = { category: 'booking', question: '  Khi nào xác nhận lịch?  ', answer: '  Sau khi chọn khung giờ.  ', visible: true };

test('admin route is an allowed return destination only for Admin', () => {
  assert.equal(loginDestination(adminChatbotPath, 'ADMIN'), adminChatbotPath);
  for (const role of ['STAFF', 'CUSTOMER']) {
    assert.equal(canAccess(role, ['ADMIN']), false);
    assert.notEqual(loginDestination(adminChatbotPath, role), adminChatbotPath);
  }
});

test('FAQ search covers answer text and Vietnamese without diacritics, with category and visibility filters', async () => {
  const { faqs } = await createDemo().load();
  const results = filterFaqs(faqs, { ...defaultFaqFilters, query: ' khung gio ', category: 'booking', visible: 'shown' });
  assert.deepEqual(results.map(item => item.category), ['booking']);
  assert.equal(filterFaqs(faqs, { ...defaultFaqFilters, visible: 'hidden' }).length, 1);
  assert.equal(paginate(faqs, 1).rows.length, 5);
  assert.equal(paginate(faqs, 99).page, 2);
  assert.equal(paginate([], 99).page, 1);
});

test('FAQ validation trims input, checks required fields, and prevents normalized duplicates', async () => {
  const { faqs } = await createDemo().load();
  const blank = validateFaq({ ...newFaq, category: 'missing', question: '  ', answer: ' \n ' }, faqs);
  assert.deepEqual(Object.keys(blank.errors), ['category', 'question', 'answer']);
  const first = faqs[0];
  assert.ok(validateFaq({ ...first, question: '  SPA   CUNG CAP NHUNG DICH VU NAO? ' }, faqs).errors.question);
  assert.deepEqual(validateFaq(first, faqs, first.id).errors, {});
});

test('FAQ demo supports adding, changing and hiding without deleting or persisting across sessions', async () => {
  const demo = createDemo();
  const start = await demo.load();
  const added = await demo.saveFaq(newFaq);
  const entry = added.faqs.at(-1);
  assert.equal(entry.question, newFaq.question.trim());
  assert.equal(entry.answer, newFaq.answer.trim());
  await assert.rejects(demo.saveFaq(newFaq), /INVALID_FAQ/);
  const edited = await demo.saveFaq({ ...entry, answer: 'Trả lời mới.' }, entry.id);
  assert.equal(edited.faqs.at(-1).answer, 'Trả lời mới.');
  const hidden = await demo.setFaqVisibility(entry.id, false);
  assert.equal(hidden.faqs.length, start.faqs.length + 1);
  assert.equal(hidden.faqs.at(-1).visible, false);
  assert.equal((await demo.setFaqVisibility(entry.id, true)).faqs.at(-1).visible, true);
  assert.equal((await createDemo().load()).faqs.length, start.faqs.length);
});

test('interactions filter by content, code, result and inclusive dates in Vietnam; newest appears first', async () => {
  const { logs } = await createDemo().load();
  assert.ok(filterInteractions(logs, { ...defaultLogFilters, query: 'DAT LICH' }).length);
  assert.equal(filterInteractions(logs, { ...defaultLogFilters, query: 'tt-007' })[0].code, 'TT-007');
  assert.equal(filterInteractions(logs, { ...defaultLogFilters, status: 'error' }).length, 1);
  const base = logs[0];
  const early = { ...base, code: 'EARLY', time: '2026-12-21T16:59:00Z' };
  const midnight = { ...base, code: 'MIDNIGHT', time: '2026-12-21T17:00:00Z' };
  const late = { ...base, code: 'LATE', time: '2026-12-22T16:59:00Z' };
  const filtered = filterInteractions([early, midnight, late], { ...defaultLogFilters, from: '2026-12-22', to: '2026-12-22' });
  assert.deepEqual(filtered.map(entry => entry.code), ['LATE', 'MIDNIGHT']);
});

test('demo failure preserves records and official switch state, and the next attempted save can succeed', async () => {
  let fail = true;
  const demo = createAdminChatbotDemo(async () => { if (fail) throw new Error('Transport failure'); }, now);
  await assert.rejects(demo.load(), /Transport failure/);
  await assert.rejects(demo.setEnabled(false), /Transport failure/);
  await assert.rejects(demo.saveFaq(newFaq), /Transport failure/);
  fail = false;
  assert.equal((await demo.load()).enabled, true);
  assert.equal((await demo.load()).faqs.length, 8);
  assert.equal((await demo.setEnabled(false)).enabled, false);
  assert.equal((await demo.setEnabled(true)).enabled, true);
});

test('usage month formats YYYY-MM as MM/YYYY and leaves unexpected values unchanged', () => {
  assert.equal(formatUsageMonth('2026-12'), '12/2026');
  assert.equal(formatUsageMonth(' 2026-01 '), '01/2026');
  assert.equal(formatUsageMonth('12/2026'), '12/2026');
});
