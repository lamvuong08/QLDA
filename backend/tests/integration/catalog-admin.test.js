// QLDA-22 MySQL integration: admin catalog writes against the real V3 schema (constraints, FKs, public visibility).
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { assertTestDatabase, loadTestConfig } from '../../scripts/test-database.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/config/database.js';
import { createTokens } from '../../src/utils/jwt.js';

describe('QLDA-22 admin catalog on MySQL V3', { concurrency: false }, () => {
  let config, pool, api, admin, categoryId, hiddenCategoryId;
  before(async () => {
    const base = loadTestConfig();
    // A fresh random schema keeps this suite independent from other integration data.
    config = { ...base, db: { ...base.db, database: 'web_spa_test_qlda22_' + randomBytes(5).toString('hex') } };
    assertTestDatabase(config);
    await runDatabaseCommand(config, 'migrate');
    pool = createPool(config);
    const [[active]] = await pool.query('SELECT DATABASE() AS name');
    assert.equal(active.name, config.db.database);
    const [u] = await pool.execute("INSERT INTO `user` (email,password_hash,ho_ten,role,trang_thai) VALUES ('admin@qlda22.test','unused','Admin','ADMIN',1)");
    admin = 'Bearer ' + createTokens(config).sign({ user_id: u.insertId, role: 'ADMIN' });
    categoryId = (await pool.execute("INSERT INTO danhmuc(ten_danh_muc) VALUES ('Massage')"))[0].insertId;
    hiddenCategoryId = (await pool.execute("INSERT INTO danhmuc(ten_danh_muc,trang_thai) VALUES ('Tạm ẩn',0)"))[0].insertId;
    api = request(createApp({ config, pool, mailer: { enabled: false } }));
  });
  after(async () => { await pool?.end(); });

  const post = (kind, body) => api.post('/api/admin/' + kind).set('Authorization', admin).send(body);
  const patch = (kind, id, body) => api.patch(`/api/admin/${kind}/${id}`).set('Authorization', admin).send(body);

  it('creates a service with DECIMAL price, NULL optional text and default visibility', async () => {
    const r = await post('services', { danhmuc_id: categoryId, ten_dich_vu: 'Massage thư giãn', don_gia: 450000, thoi_luong: 60, mo_ta_ngan: '  ', luu_y: 'Không phải tư vấn y khoa' }).expect(201);
    assert.equal(r.body.data.don_gia, '450000.00'); assert.equal(r.body.data.trang_thai, 1); assert.equal(r.body.data.mo_ta_ngan, null);
    assert.equal(r.body.data.ten_danh_muc, 'Massage');
    const [[row]] = await pool.execute('SELECT don_gia, thoi_luong, luu_y FROM dichvu WHERE dichvu_id=?', [r.body.data.dichvu_id]);
    assert.deepEqual(row, { don_gia: '450000.00', thoi_luong: 60, luu_y: 'Không phải tư vấn y khoa' });
    // Same name in the same category (collation is case- and accent-insensitive) is rejected.
    assert.equal((await post('services', { danhmuc_id: categoryId, ten_dich_vu: 'MASSAGE THU GIAN', don_gia: 1, thoi_luong: 30 }).expect(409)).body.code, 'DUPLICATE_NAME');
    assert.equal((await post('services', { danhmuc_id: 999999, ten_dich_vu: 'X', don_gia: 1, thoi_luong: 30 }).expect(400)).body.code, 'CATEGORY_NOT_FOUND');
    await post('services', { danhmuc_id: hiddenCategoryId, ten_dich_vu: 'Massage thư giãn', don_gia: 1, thoi_luong: 30 }).expect(201);
  });

  it('hiding a service removes it (and its packages) from the public catalog but keeps it for admins', async () => {
    const s = (await post('services', { danhmuc_id: categoryId, ten_dich_vu: 'Đá nóng', don_gia: '250000.50', thoi_luong: 90 }).expect(201)).body.data;
    const p = (await post('packages', { dichvu_id: s.dichvu_id, ten_goi: 'Gói đá nóng', so_buoi: 5, don_gia: 1000000, thoi_han_ngay: 90 }).expect(201)).body.data;
    await api.get('/api/services/' + s.dichvu_id).expect(200);
    await api.get('/api/packages/' + p.goi_id).expect(200);
    await patch('services', s.dichvu_id, { trang_thai: 0 }).expect(200);
    await api.get('/api/services/' + s.dichvu_id).expect(404);
    await api.get('/api/packages/' + p.goi_id).expect(404);
    const listed = await api.get('/api/admin/services').query({ trang_thai: '0', category_id: String(categoryId) }).set('Authorization', admin).expect(200);
    assert.deepEqual(listed.body.data.map(x => x.dichvu_id), [s.dichvu_id]);
    assert.equal((await api.get('/api/admin/packages/' + p.goi_id).set('Authorization', admin).expect(200)).body.data.dich_vu_trang_thai, 0);
    await patch('services', s.dichvu_id, { trang_thai: 1, don_gia: 300000 }).expect(200);
    assert.equal((await api.get('/api/services/' + s.dichvu_id).expect(200)).body.data.don_gia, '300000.00');
  });

  it('edits packages; a package already in an order cannot move to another service', async () => {
    const [s1, s2] = await Promise.all(['Gội đầu', 'Chăm sóc da'].map(async name =>
      (await post('services', { danhmuc_id: categoryId, ten_dich_vu: name, don_gia: 200000, thoi_luong: 45 }).expect(201)).body.data.dichvu_id));
    const p = (await post('packages', { dichvu_id: s1, ten_goi: 'Gói 3 buổi', so_buoi: 3, don_gia: 500000, thoi_han_ngay: 60, chinh_sach: 'Hết hạn sau 60 ngày' }).expect(201)).body.data;
    assert.equal((await patch('packages', p.goi_id, { dichvu_id: s2 }).expect(200)).body.data.ten_dich_vu, 'Chăm sóc da');
    const [[c]] = await pool.execute("SELECT user_id FROM `user` WHERE role='ADMIN' LIMIT 1");
    const [o] = await pool.execute("INSERT INTO donhang(ma_don_hang,user_id,tong_tien) VALUES ('QLDA22-1',?,500000)", [c.user_id]);
    await pool.execute("INSERT INTO ct_donhang(donhang_id,dichvu_id,goi_id,ten_hang_muc,don_gia,tong_so_buoi,thoi_luong,thoi_han_ngay) VALUES (?,?,?,'Gói 3 buổi',500000,3,45,60)", [o.insertId, s2, p.goi_id]);
    assert.equal((await patch('packages', p.goi_id, { dichvu_id: s1 }).expect(409)).body.code, 'PACKAGE_IN_USE');
    // Price changes are allowed: the sold order keeps its own snapshot in ct_donhang.
    await patch('packages', p.goi_id, { don_gia: 650000, so_buoi: 4, trang_thai: 0 }).expect(200);
    const [[line]] = await pool.execute('SELECT don_gia, tong_so_buoi FROM ct_donhang WHERE donhang_id=?', [o.insertId]);
    assert.deepEqual(line, { don_gia: '500000.00', tong_so_buoi: 3 });
    assert.equal((await patch('packages', p.goi_id, { dichvu_id: 999999 }).expect(400)).body.code, 'SERVICE_NOT_FOUND');
    await patch('packages', 999999, { trang_thai: 1 }).expect(404);
  });

  it('lists categories with service counts and paginates services including hidden ones', async () => {
    const cats = (await api.get('/api/admin/categories').set('Authorization', admin).expect(200)).body.data;
    assert.ok(cats.some(c => c.danhmuc_id === hiddenCategoryId && c.trang_thai === 0 && c.so_dich_vu === 1));
    const page = await api.get('/api/admin/services').query({ limit: '2', page: '2' }).set('Authorization', admin).expect(200);
    assert.equal(page.body.pagination.total, 5); assert.equal(page.body.data.length, 2);
    const search = await api.get('/api/admin/services').query({ search: 'đá' }).set('Authorization', admin).expect(200);
    // The V3 collation ignores accents and treats đ as d: 'đá' matches 'Gội đầu' and 'Chăm sóc da' too.
    assert.deepEqual(search.body.data.map(x => x.ten_dich_vu).sort(), ['Chăm sóc da', 'Gội đầu', 'Đá nóng']);
  });

  it('only touches the throwaway schema', () => { assertTestDatabase(config); assert.match(config.db.database, /^web_spa_test_qlda22_[0-9a-f]{10}$/); });
});
