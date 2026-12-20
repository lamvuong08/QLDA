import { runInTransaction } from '../../config/database.js';
import { escapeLike } from './catalog.repository.js';

// QLDA-22: admin view of the catalog. Unlike the public catalog it includes hidden rows (trang_thai = 0).
const serviceColumns = `s.dichvu_id, s.danhmuc_id, c.ten_danh_muc, c.trang_thai AS danh_muc_trang_thai, s.ten_dich_vu, s.mo_ta_ngan,
  s.mo_ta_chi_tiet, s.loi_ich, s.quy_trinh, s.luu_y, s.don_gia, s.thoi_luong, s.hinh_anh, s.trang_thai, s.ngay_tao, s.ngay_cap_nhat`;
const serviceFrom = 'dichvu s JOIN danhmuc c ON c.danhmuc_id = s.danhmuc_id';
const packageColumns = `p.goi_id, p.dichvu_id, s.ten_dich_vu, s.trang_thai AS dich_vu_trang_thai, p.ten_goi, p.mo_ta, p.so_buoi,
  p.don_gia, p.thoi_han_ngay, p.chinh_sach, p.hinh_anh, p.trang_thai, p.ngay_tao, p.ngay_cap_nhat`;
const packageFrom = 'goilieutrinh p JOIN dichvu s ON s.dichvu_id = p.dichvu_id';
const definitions = {
  services: { table: 'dichvu', pk: 'dichvu_id', alias: 's', columns: serviceColumns, from: serviceFrom, name: 'ten_dich_vu', parent: 'danhmuc_id', filter: ['category_id', 's.danhmuc_id'],
    editable: ['danhmuc_id', 'ten_dich_vu', 'mo_ta_ngan', 'mo_ta_chi_tiet', 'loi_ich', 'quy_trinh', 'luu_y', 'don_gia', 'thoi_luong', 'hinh_anh', 'trang_thai'] },
  packages: { table: 'goilieutrinh', pk: 'goi_id', alias: 'p', columns: packageColumns, from: packageFrom, name: 'ten_goi', parent: 'dichvu_id', filter: ['service_id', 'p.dichvu_id'],
    editable: ['dichvu_id', 'ten_goi', 'mo_ta', 'so_buoi', 'don_gia', 'thoi_han_ngay', 'chinh_sach', 'hinh_anh', 'trang_thai'] },
};
// Parent table checked when a row is created or re-linked: a service needs a category, a package needs a service.
const parents = { services: ['danhmuc', 'danhmuc_id'], packages: ['dichvu', 'dichvu_id'] };

export function buildAdminListQuery(kind, q) {
  const d = definitions[kind];
  if (!d) throw new Error('Invalid resource');
  const conditions = [], values = [];
  if (q.search) { conditions.push(`${d.alias}.${d.name} LIKE ? ESCAPE '!'`); values.push(`%${escapeLike(q.search)}%`); }
  if (q.trang_thai !== undefined) { conditions.push(`${d.alias}.trang_thai = ?`); values.push(q.trang_thai); }
  if (q[d.filter[0]] !== undefined) { conditions.push(`${d.filter[1]} = ?`); values.push(q[d.filter[0]]); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return {
    count: `SELECT COUNT(*) AS total FROM ${d.from} ${where}`, values,
    list: `SELECT ${d.columns} FROM ${d.from} ${where} ORDER BY ${d.alias}.${d.pk} ASC LIMIT ? OFFSET ?`,
  };
}

export function createCatalogAdminRepository(pool) {
  const find = async (kind, id, db = pool) => {
    const d = definitions[kind];
    const [rows] = await db.execute(`SELECT ${d.columns} FROM ${d.from} WHERE ${d.alias}.${d.pk} = ?`, [id]);
    return rows[0] ?? null;
  };
  // Same display name under the same parent would be ambiguous for staff and customers (not a DB constraint).
  const nameTaken = async (db, kind, name, parentId, exceptId) => {
    const d = definitions[kind];
    const [rows] = await db.execute(`SELECT 1 FROM ${d.table} WHERE ${d.name} = ? AND ${d.parent} = ? AND ${d.pk} <> ? LIMIT 1`, [name, parentId, exceptId ?? 0]);
    return rows.length > 0;
  };
  const parentExists = async (db, kind, parentId) => {
    const [table, pk] = parents[kind];
    const [rows] = await db.execute(`SELECT 1 FROM ${table} WHERE ${pk} = ? FOR SHARE`, [parentId]);
    return rows.length > 0;
  };

  return {
    async listCategories() {
      const [rows] = await pool.execute(`SELECT c.danhmuc_id, c.ten_danh_muc, c.trang_thai, COUNT(s.dichvu_id) AS so_dich_vu
        FROM danhmuc c LEFT JOIN dichvu s ON s.danhmuc_id = c.danhmuc_id GROUP BY c.danhmuc_id, c.ten_danh_muc, c.trang_thai ORDER BY c.ten_danh_muc ASC`);
      return rows.map(row => ({ ...row, so_dich_vu: Number(row.so_dich_vu) }));
    },
    async list(kind, q) {
      const sql = buildAdminListQuery(kind, q);
      const [[row]] = await pool.execute(sql.count, sql.values);
      const [data] = await pool.execute(sql.list, [...sql.values, String(q.limit), String((q.page - 1) * q.limit)]);
      return { data, total: Number(row.total) };
    },
    detail: (kind, id) => find(kind, id),
    /** Returns { row } or { error: 'PARENT_NOT_FOUND' | 'DUPLICATE_NAME' }. */
    async create(kind, data) {
      const d = definitions[kind];
      return runInTransaction(pool, async db => {
        if (!await parentExists(db, kind, data[d.parent])) return { error: 'PARENT_NOT_FOUND' };
        if (await nameTaken(db, kind, data[d.name], data[d.parent])) return { error: 'DUPLICATE_NAME' };
        const keys = d.editable.filter(key => data[key] !== undefined);
        const [result] = await db.execute(`INSERT INTO ${d.table} (${keys.map(k => `\`${k}\``).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`, keys.map(k => data[k]));
        return { row: await find(kind, result.insertId, db) };
      });
    },
    /** Returns { row } or { error: 'NOT_FOUND' | 'PARENT_NOT_FOUND' | 'DUPLICATE_NAME' | 'PACKAGE_IN_USE' }. */
    async update(kind, id, changes) {
      const d = definitions[kind];
      return runInTransaction(pool, async db => {
        const [rows] = await db.execute(`SELECT ${d.pk}, ${d.name}, ${d.parent} FROM ${d.table} WHERE ${d.pk} = ? FOR UPDATE`, [id]);
        const current = rows[0];
        if (!current) return { error: 'NOT_FOUND' };
        const parentId = changes[d.parent] ?? current[d.parent];
        if (changes[d.parent] !== undefined && changes[d.parent] !== current[d.parent]) {
          if (!await parentExists(db, kind, parentId)) return { error: 'PARENT_NOT_FOUND' };
          // ct_donhang references (goi_id, dichvu_id): a sold package cannot move to another service.
          if (kind === 'packages') {
            const [used] = await db.execute('SELECT 1 FROM ct_donhang WHERE goi_id = ? LIMIT 1 FOR SHARE', [id]);
            if (used.length) return { error: 'PACKAGE_IN_USE' };
          }
        }
        if (await nameTaken(db, kind, changes[d.name] ?? current[d.name], parentId, id)) return { error: 'DUPLICATE_NAME' };
        const keys = d.editable.filter(key => Object.hasOwn(changes, key));
        await db.execute(`UPDATE ${d.table} SET ${keys.map(k => `\`${k}\` = ?`).join(', ')} WHERE ${d.pk} = ?`, [...keys.map(k => changes[k]), id]);
        return { row: await find(kind, id, db) };
      });
    },
  };
}
