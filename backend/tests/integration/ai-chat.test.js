// QLDA-33 MySQL integration: draft FAQ seed + catalog feed the RAG context of POST /api/chat (Gemini replaced by a fake).
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import mysql from 'mysql2/promise';
import request from 'supertest';
import { assertTestDatabase, loadTestConfig } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/config/database.js';
import { createChatRepository } from '../../src/modules/ai-chat/ai-chat.repository.js';
import { createChatService } from '../../src/modules/ai-chat/ai-chat.service.js';
import { createSpendingGuard } from '../../src/modules/ai-chat/budget.js';

let config, pool, api, prompts, nextReply, hiddenService, visibleService;
const fake = { model: 'fake-gemini', async generate(req) { prompts.push(req); return { text: nextReply, usage: { input: 1000, output: 50 } }; } };
const ask = (message, history) => api.post('/api/chat').send(history ? { message, history } : { message });
const lastContext = () => prompts.at(-1).messages.at(-1).text;

before(async () => {
  const base = loadTestConfig();
  config = { ...base, db: { ...base.db, database: 'web_spa_test_qlda33_' + randomBytes(5).toString('hex') } };
  assertTestDatabase(config);
  await runDatabaseCommand(config, 'migrate');
  pool = createPool(config);
  const [[active]] = await pool.query('SELECT DATABASE() AS name');
  assert.equal(active.name, config.db.database);
  await pool.execute("INSERT INTO `user` (email,password_hash,ho_ten,role,trang_thai) VALUES ('admin@qlda33.test','unused','Admin','ADMIN',1)");
  // The draft FAQ seed, pointed at the throwaway schema.
  const seed = (await readFile(new URL('../../../database/seeds/03_faq_seed.sql', import.meta.url), 'utf8')).replaceAll('`web_spa_v3`', '`' + config.db.database + '`');
  const c = await mysql.createConnection({ ...config.db, multipleStatements: true });
  try { await c.query(seed); await c.query(seed); } finally { await c.end(); }
  const [cat] = await pool.execute("INSERT INTO danhmuc (ten_danh_muc) VALUES ('Massage')");
  visibleService = (await pool.execute("INSERT INTO dichvu (danhmuc_id,ten_dich_vu,don_gia,thoi_luong) VALUES (?, 'Massage thư giãn', 450000, 60)", [cat.insertId]))[0].insertId;
  hiddenService = (await pool.execute("INSERT INTO dichvu (danhmuc_id,ten_dich_vu,don_gia,thoi_luong,trang_thai) VALUES (?, 'Massage đá nóng ẩn', 999000, 90, 0)", [cat.insertId]))[0].insertId;
  await pool.execute("INSERT INTO goilieutrinh (dichvu_id,ten_goi,so_buoi,don_gia,thoi_han_ngay) VALUES (?, 'Gói Massage 5 buổi', 5, 2000000, 90)", [visibleService]);
  await pool.execute("INSERT INTO faq (cau_hoi,cau_tra_loi,chu_de,tu_khoa,trang_thai,nguoi_cap_nhat_id) SELECT 'Spa có khuyến mãi bí mật không?','Ẩn','Ưu đãi','khuyến mãi bí mật',0,user_id FROM `user` LIMIT 1");
  const chat = { config: { rateLimitPerMinute: 100 }, service: createChatService({
    repository: createChatRepository(pool, { ttlMs: 0 }), llm: fake, enabled: true, logger: { error() {} },
    budget: createSpendingGuard({ limitVnd: 0, inputPricePer1M: 8000, outputPricePer1M: 65000 }) }) };
  api = request(createApp({ config, pool, mailer: { enabled: false }, chat }));
});
after(async () => { await pool?.end(); });

test('the draft FAQ seed inserts once (re-runnable) and links rows to an admin', async () => {
  const [[row]] = await pool.query('SELECT COUNT(*) AS n, COUNT(DISTINCT cau_hoi) AS d, MIN(nguoi_cap_nhat_id) AS who FROM faq WHERE trang_thai = 1');
  assert.equal(Number(row.n), 14); assert.equal(Number(row.d), 14); assert.ok(row.who);
});

test('FAQ question → approved FAQ in the prompt; the model reply is returned with only valid ids', async () => {
  prompts = [];
  const [[cancel]] = await pool.query("SELECT faq_id FROM faq WHERE cau_hoi LIKE 'Làm thế nào để hủy%'");
  nextReply = JSON.stringify({ kind: 'answer', answer: 'Bạn mở Lịch của tôi để hủy.', faq_ids: [cancel.faq_id, 9999], service_ids: [hiddenService], package_ids: [] });
  const r = await ask('Mình muốn hủy lịch hẹn thì làm sao?').expect('Cache-Control', 'no-store').expect(200);
  assert.deepEqual([r.body.data.kind, r.body.data.faq_ids, r.body.data.service_ids], ['answer', [cancel.faq_id], []]);
  assert.match(lastContext(), new RegExp(`\\[FAQ#${cancel.faq_id}\\] \\(Chủ đề: Chính sách\\)`));
  assert.equal(lastContext().includes('khuyến mãi bí mật'), false);
});

test('catalog question → only on-sale services/packages with exact prices reach the prompt and the reply', async () => {
  prompts = [];
  nextReply = JSON.stringify({ kind: 'answer', answer: 'Massage thư giãn 450.000 đ / 60 phút.', faq_ids: [], service_ids: [visibleService], package_ids: [] });
  const r = await ask('Massage giá bao nhiêu vậy?').expect(200);
  assert.ok(lastContext().includes(`[DV#${visibleService}] Massage thư giãn | 60 phút | 450.000 đ | Loại: Massage`));
  assert.equal(lastContext().includes('đá nóng ẩn'), false);
  assert.deepEqual(r.body.data.services, [{ dichvu_id: visibleService, ten_dich_vu: 'Massage thư giãn', don_gia: '450000.00', thoi_luong: 60, ten_danh_muc: 'Massage' }]);
  assert.equal(r.body.data.source, 'llm');
});

test('medical question is answered by the guard without calling the model; bad input is 400', async () => {
  prompts = [];
  const r = await ask('Tôi đang mang thai có nên massage không?').expect(200);
  assert.deepEqual([r.body.data.kind, r.body.data.source, prompts.length], ['medical', 'guard', 0]);
  for (const body of [{}, { message: 1 }, { message: 'hi', role: 'admin' }, { message: 'hi', history: [{ role: 'system', text: 'x' }] }, { message: 'x'.repeat(2001) }]) {
    assert.equal((await api.post('/api/chat').send(body).expect(400)).body.code, 'VALIDATION_ERROR');
  }
  await ask('   ').expect(400);
});

test('chatbot off (no key / CHATBOT_ENABLED=false) answers 503 CHATBOT_DISABLED without touching the model', async () => {
  const offApi = request(createApp({ config, pool, mailer: { enabled: false } })); // default: reads env, test env has no LLM key
  const r = await offApi.post('/api/chat').send({ message: 'Giá massage?' }).expect(503);
  assert.equal(r.body.code, 'CHATBOT_DISABLED');
});
