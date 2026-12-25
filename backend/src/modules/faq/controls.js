import { runInTransaction } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';

const month = now => new Date(now + 7 * 3600000).toISOString().slice(0, 7);
const disabled = () => new AppError(503, 'CHATBOT_DISABLED', 'Chatbot đang tắt. Vui lòng liên hệ nhân viên An Mộc Spa.');
const round = cost => Math.ceil(cost * 1e6) / 1e6;

export function createControls(pool, database, config = {}, clock = Date.now) {
  const meta = database + '_meta';
  const ceiling = config.spendingLimitVnd || 0;
  const cost = (input, output) => round((input * config.inputPricePer1M + output * config.outputPricePer1M) / 1e6);

  async function read(db, lock = false) {
    const [[row]] = await db.query('SELECT enabled,limit_vnd,revision FROM ??.chatbot_settings WHERE id=1' +
      (lock ? ' FOR UPDATE' : ''), [meta]);
    const limitVnd = row.limit_vnd ?? ceiling;
    return { enabled: Boolean(row.enabled), effectiveEnabled: Boolean(row.enabled && config.enabled),
      limitVnd, effectiveLimitVnd: ceiling ? Math.min(ceiling, limitVnd || ceiling) : limitVnd, revision: row.revision };
  }

  async function usage(db = pool, key = month(clock())) {
    const [[row]] = await db.query('SELECT * FROM ??.chatbot_usage WHERE month_key=?', [meta, key]);
    return { month: key, spentVnd: Number(row?.spent ?? 0), reservedVnd: Number(row?.reserved ?? 0),
      requests: row?.requests ?? 0, estimated: row?.estimated ?? 0 };
  }

  return {
    lock: db => read(db, true),
    invalidate: db => db.query('UPDATE ??.chatbot_settings SET revision=revision+1 WHERE id=1', [meta]),
    settings: () => read(pool),
    updateSettings: (editor, patch) => runInTransaction(pool, async db => {
      await read(db, true);
      await db.query(`UPDATE ??.chatbot_settings SET enabled=COALESCE(?,enabled),
        limit_vnd=COALESCE(?,limit_vnd), editor_id=?, revision=revision+1 WHERE id=1`,
      [meta, patch.enabled ?? null, patch.limitVnd ?? null, editor]);
      return read(db);
    }),
    usage: () => usage(),
    // Reserve under the singleton lock. Never keep a transaction open during a network call.
    reserve: (input, output, revision) => runInTransaction(pool, async db => {
      const state = await read(db, true);
      if (!state.effectiveEnabled) throw disabled();
      if (revision !== state.revision) throw new AppError(503, 'CHATBOT_CHANGED', 'Dữ liệu vừa thay đổi. Vui lòng thử lại.');
      const key = month(clock());
      const amount = cost(input, output);
      const { spentVnd, reservedVnd } = await usage(db, key);
      if (state.effectiveLimitVnd && (spentVnd + reservedVnd + amount > state.effectiveLimitVnd ||
          !config.inputPricePer1M || !config.outputPricePer1M)) {
        throw new AppError(503, 'CHATBOT_BUDGET_EXCEEDED', 'Đã đạt giới hạn sử dụng. Vui lòng liên hệ nhân viên An Mộc Spa.');
      }
      await db.query(`INSERT INTO ??.chatbot_usage (month_key,reserved) VALUES (?,?)
        ON DUPLICATE KEY UPDATE reserved=reserved+?`, [meta, key, amount, amount]);
      return { key, amount };
    }),
    async settle({ key, amount }, tokens) {
      const known = tokens && Number.isSafeInteger(tokens.input) && tokens.input > 0 &&
        Number.isSafeInteger(tokens.output) && tokens.output >= 0;
      const charge = known ? cost(tokens.input, tokens.output) : amount;
      await pool.query(`UPDATE ??.chatbot_usage SET reserved=reserved-?, spent=spent+?,
        requests=requests+1, estimated=estimated+? WHERE month_key=?`, [meta, amount, charge, known ? 0 : 1, key]);
    },
  };
}
