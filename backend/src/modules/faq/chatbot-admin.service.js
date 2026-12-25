import { runInTransaction } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';

const topics = { general: 'Chung', services: 'Dịch vụ', packages: 'Gói liệu trình',
  booking: 'Đặt lịch', policies: 'Chính sách', payment: 'Thanh toán' };
const categories = new Map(Object.entries(topics).flatMap(([key, name]) => [[name, key], [key, key]]));
const fields = 'faq_id AS id, chu_de AS category, cau_hoi AS question, cau_tra_loi AS answer, trang_thai AS visible, ngay_cap_nhat AS updatedAt';
const present = row => ({ ...row, visible: Boolean(row.visible), category: categories.get(row.category) ?? 'general' });
const normalize = text => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  .replace(/đ/g, 'd').trim().replace(/\s+/g, ' ');

export function createChatbotAdminService(pool, controls) {
  async function save(editor, id, patch) {
    return runInTransaction(pool, async db => {
      // Serialize admin edits even when faq is empty. V3 has no unique key on normalized TEXT.
      await controls.lock(db);
      let current;
      if (id) {
        [[current]] = await db.execute('SELECT ' + fields + ' FROM faq WHERE faq_id=? FOR UPDATE', [id]);
        if (!current) throw new AppError(404, 'FAQ_NOT_FOUND', 'Không tìm thấy FAQ');
      }
      if (patch.question) {
        const [others] = await db.execute('SELECT cau_hoi FROM faq WHERE faq_id<>?', [id ?? 0]);
        const key = normalize(patch.question);
        if (others.some(row => normalize(row.cau_hoi) === key)) {
          throw new AppError(409, 'FAQ_DUPLICATE', 'Câu hỏi này đã tồn tại');
        }
      }
      const draft = { ...current, ...patch };
      const values = [draft.question, draft.answer, patch.category ? topics[patch.category] : current.category,
        Number(draft.visible), editor];
      if (id) {
        await db.execute('UPDATE faq SET cau_hoi=?,cau_tra_loi=?,chu_de=?,trang_thai=?,nguoi_cap_nhat_id=? WHERE faq_id=?', [...values, id]);
      } else {
        const [result] = await db.execute('INSERT INTO faq (cau_hoi,cau_tra_loi,chu_de,trang_thai,nguoi_cap_nhat_id) VALUES (?,?,?,?,?)', values);
        id = result.insertId;
      }
      await controls.invalidate(db);
      const [[row]] = await db.execute('SELECT ' + fields + ' FROM faq WHERE faq_id=?', [id]);
      return present(row);
    });
  }
  return {
    async listFaqs({ page, limit }) {
      const [rows] = await pool.query('SELECT ' + fields + ' FROM faq ORDER BY ngay_cap_nhat DESC, faq_id DESC LIMIT ? OFFSET ?',
        [limit, (page - 1) * limit]);
      return rows.map(present);
    },
    createFaq: (editor, draft) => save(editor, null, draft),
    updateFaq: (editor, id, patch) => save(editor, id, patch),
    settings: controls.settings,
    updateSettings: controls.updateSettings,
    usage: controls.usage,
    async logs({ page, limit }) {
      const [rows] = await pool.query(`SELECT CONCAT('CHAT-', a.tinnhan_id) AS code, a.thoi_gian_gui AS time,
        q.noi_dung AS question, a.noi_dung AS reply, a.thoi_gian_phan_hoi_ms AS durationMs, a.ma_loi AS errorMessage,
        CASE WHEN a.trang_thai='ERROR' THEN 'error' WHEN a.ngoai_pham_vi=1 THEN 'outside' ELSE 'success' END AS status
        FROM tin_nhan a JOIN tin_nhan q ON q.phien_id=a.phien_id AND q.nguoi_gui='USER'
        JOIN phien_chat p ON p.phien_id=a.phien_id
        WHERE a.nguoi_gui='AI' AND p.tieu_de='QLDA-26'
        ORDER BY a.tinnhan_id DESC LIMIT ? OFFSET ?`, [limit, (page - 1) * limit]);
      return rows;
    },
  };
}
