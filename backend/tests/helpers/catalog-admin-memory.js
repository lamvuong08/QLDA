// In-memory admin catalog repository with the same contract as catalog.admin.repository.js (QLDA-22 tests only).
export function memoryCatalogAdminRepository() {
  const categories = new Map([[1, { danhmuc_id: 1, ten_danh_muc: 'Massage', trang_thai: 1 }], [2, { danhmuc_id: 2, ten_danh_muc: 'Chăm sóc da', trang_thai: 0 }]]);
  const services = new Map(), packages = new Map(), soldPackages = new Set();
  const tables = { services: [services, 'dichvu_id', 'ten_dich_vu', 'danhmuc_id', categories], packages: [packages, 'goi_id', 'ten_goi', 'dichvu_id', services] };
  const view = (kind, row) => kind === 'services'
    ? { ...row, ten_danh_muc: categories.get(row.danhmuc_id).ten_danh_muc, danh_muc_trang_thai: categories.get(row.danhmuc_id).trang_thai }
    : { ...row, ten_dich_vu: services.get(row.dichvu_id).ten_dich_vu, dich_vu_trang_thai: services.get(row.dichvu_id).trang_thai };
  const taken = (kind, name, parent, except) => {
    const [rows, pk, nameKey, parentKey] = tables[kind];
    return [...rows.values()].some(r => r[pk] !== except && r[parentKey] === parent && r[nameKey].toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi'));
  };
  return {
    services, packages, soldPackages, categories,
    async listCategories() { return [...categories.values()].map(c => ({ ...c, so_dich_vu: [...services.values()].filter(s => s.danhmuc_id === c.danhmuc_id).length })); },
    async list(kind, q) {
      const [rows, , nameKey, parentKey] = tables[kind];
      const filterKey = kind === 'services' ? 'category_id' : 'service_id';
      const all = [...rows.values()].filter(r => (!q.search || r[nameKey].includes(q.search)) && (q.trang_thai === undefined || r.trang_thai === q.trang_thai)
        && (q[filterKey] === undefined || r[parentKey] === q[filterKey]));
      return { data: all.slice((q.page - 1) * q.limit, q.page * q.limit).map(r => view(kind, r)), total: all.length };
    },
    async detail(kind, id) { const row = tables[kind][0].get(id); return row ? view(kind, row) : null; },
    async create(kind, data) {
      const [rows, pk, nameKey, parentKey, parentRows] = tables[kind];
      if (!parentRows.has(data[parentKey])) return { error: 'PARENT_NOT_FOUND' };
      if (taken(kind, data[nameKey], data[parentKey])) return { error: 'DUPLICATE_NAME' };
      const id = rows.size + 1;
      rows.set(id, { trang_thai: 1, hinh_anh: null, ...data, [pk]: id });
      return { row: view(kind, rows.get(id)) };
    },
    async update(kind, id, changes) {
      const [rows, , nameKey, parentKey, parentRows] = tables[kind];
      const row = rows.get(id);
      if (!row) return { error: 'NOT_FOUND' };
      const parent = changes[parentKey] ?? row[parentKey];
      if (changes[parentKey] !== undefined && changes[parentKey] !== row[parentKey]) {
        if (!parentRows.has(parent)) return { error: 'PARENT_NOT_FOUND' };
        if (kind === 'packages' && soldPackages.has(id)) return { error: 'PACKAGE_IN_USE' };
      }
      if (taken(kind, changes[nameKey] ?? row[nameKey], parent, id)) return { error: 'DUPLICATE_NAME' };
      Object.assign(row, changes);
      return { row: view(kind, row) };
    },
  };
}
