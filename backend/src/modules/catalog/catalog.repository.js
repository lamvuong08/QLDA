const definitions = {
  categories: { from: 'danhmuc c', pk: 'c.danhmuc_id', active: 'c.trang_thai = 1', fields: 'c.danhmuc_id,c.ten_danh_muc,c.mo_ta,c.hinh_anh', search: ['c.ten_danh_muc'] },
  services: {
    from: 'dichvu s JOIN danhmuc c ON c.danhmuc_id=s.danhmuc_id', pk: 's.dichvu_id', active: 's.trang_thai=1 AND c.trang_thai=1',
    fields: 's.dichvu_id,s.danhmuc_id,c.ten_danh_muc,s.ten_dich_vu,s.mo_ta_ngan,s.mo_ta_chi_tiet,s.loi_ich,s.quy_trinh,s.luu_y,s.don_gia,s.thoi_luong,s.hinh_anh',
    search: ['s.ten_dich_vu','s.mo_ta_ngan'], price: 's.don_gia', duration: 's.thoi_luong',
    sort: { name: 's.ten_dich_vu', price: 's.don_gia', duration: 's.thoi_luong', newest: 's.ngay_tao' },
  },
  packages: {
    from: 'goilieutrinh p JOIN dichvu s ON s.dichvu_id=p.dichvu_id JOIN danhmuc c ON c.danhmuc_id=s.danhmuc_id', pk: 'p.goi_id', active: 'p.trang_thai=1 AND s.trang_thai=1 AND c.trang_thai=1',
    fields: 'p.goi_id,p.ten_goi,p.mo_ta,p.so_buoi,p.don_gia,p.thoi_han_ngay,p.chinh_sach,p.hinh_anh,s.dichvu_id,s.ten_dich_vu,s.thoi_luong,c.danhmuc_id,c.ten_danh_muc',
    search: ['p.ten_goi','p.mo_ta','s.ten_dich_vu'], price: 'p.don_gia', duration: 's.thoi_luong', sessions: 'p.so_buoi',
    sort: { name: 'p.ten_goi', price: 'p.don_gia', duration: 's.thoi_luong', sessions: 'p.so_buoi', newest: 'p.ngay_tao' },
  },
};
export const escapeLike = value => value.replace(/[!%_]/g, c => '!' + c);
export function buildQuery(kind, q) {
  const d = definitions[kind]; if (!d) throw new Error('Invalid resource');
  const conditions = [d.active], values = [];
  const add = (sql, value) => { conditions.push(sql); values.push(value); };
  if (q.search) { conditions.push('(' + d.search.map(c => `${c} LIKE ? ESCAPE '!'`).join(' OR ') + ')'); values.push(...d.search.map(() => `%${escapeLike(q.search)}%`)); }
  if (q.category_id !== undefined) add('c.danhmuc_id=?', q.category_id);
  if (q.service_id !== undefined) add('s.dichvu_id=?', q.service_id);
  for (const name of ['price','duration','sessions']) for (const [prefix, operator] of [['min','>='],['max','<=']]) {
    const v = q[`${prefix}_${name}`]; if (v !== undefined) add(`${d[name]} ${operator} ?`, v);
  }
  const where = conditions.join(' AND ');
  const column = kind === 'categories' ? d.pk : d.sort[q.sort_by];
  const direction = kind === 'categories' ? 'ASC' : q.sort_order === 'asc' ? 'ASC' : 'DESC';
  if (!column) throw new Error('Invalid sort');
  return {
    count: `SELECT COUNT(*) AS total FROM ${d.from} WHERE ${where}`, values,
    list: `SELECT ${d.fields} FROM ${d.from} WHERE ${where} ORDER BY ${column} ${direction}, ${d.pk} ASC LIMIT ? OFFSET ?`,
  };
}
export function createCatalogRepository(pool) {
  return {
    async list(kind, q) {
      const sql = buildQuery(kind, q);
      const [[row]] = await pool.execute(sql.count, sql.values);
      const [data] = await pool.execute(sql.list, [...sql.values, String(q.limit), String((q.page - 1) * q.limit)]);
      return { data, total: Number(row.total) };
    },
    async detail(kind, id) {
      const d = definitions[kind];
      const [rows] = await pool.execute(`SELECT ${d.fields} FROM ${d.from} WHERE ${d.active} AND ${d.pk}=?`, [id]);
      return rows[0] ?? null;
    },
  };
}
