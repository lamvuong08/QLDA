// QLDA-22 unit tests: admin catalog validation, SQL builder and business errors (no MySQL).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPackageSchema, createServiceSchema, parseAdminId, parseAdminQuery, updatePackageSchema, updateServiceSchema } from '../../src/modules/catalog/catalog.admin.validation.js';
import { buildAdminListQuery } from '../../src/modules/catalog/catalog.admin.repository.js';
import { createCatalogAdminService } from '../../src/modules/catalog/catalog.admin.service.js';
import { memoryCatalogAdminRepository } from '../helpers/catalog-admin-memory.js';

const service = { danhmuc_id: 1, ten_dich_vu: ' Massage thư giãn ', don_gia: 450000, thoi_luong: 60, mo_ta_ngan: '  ' };
const pkg = { dichvu_id: 1, ten_goi: 'Gói An Nhiên', so_buoi: 5, don_gia: '2000000.50', thoi_han_ngay: 90 };
const rejects = (promise, status, code) => assert.rejects(promise, e => e.status === status && e.code === code);

test('service input follows the V3 columns: money as DECIMAL string, blank text becomes NULL', () => {
  const ok = createServiceSchema.parse(service);
  assert.equal(ok.ten_dich_vu, 'Massage thư giãn'); assert.equal(ok.don_gia, '450000'); assert.equal(ok.mo_ta_ngan, null); assert.equal(ok.trang_thai, undefined);
  assert.equal(createServiceSchema.parse({ ...service, don_gia: '450000.5', hinh_anh: 'https://cdn.example/a.jpg', trang_thai: 0 }).don_gia, '450000.5');
  for (const body of [{ ...service, don_gia: 0 }, { ...service, don_gia: '0.00' }, { ...service, don_gia: 1.5 }, { ...service, don_gia: '1.234' }, { ...service, don_gia: '12345678901234' },
    { ...service, thoi_luong: 0 }, { ...service, thoi_luong: 1441 }, { ...service, thoi_luong: '60' }, { ...service, ten_dich_vu: ' ' }, { ...service, ten_dich_vu: 'x'.repeat(151) },
    { ...service, danhmuc_id: '1' }, { ...service, trang_thai: 2 }, { ...service, hinh_anh: 'javascript:alert(1)' }, { ...service, dichvu_id: 9 }, { ...service, ngay_tao: '2026-01-01' }]) {
    assert.equal(createServiceSchema.safeParse(body).success, false, JSON.stringify(body));
  }
});

test('package input enforces so_buoi >= 2, positive price and validity days', () => {
  assert.equal(createPackageSchema.parse(pkg).don_gia, '2000000.50');
  for (const body of [{ ...pkg, so_buoi: 1 }, { ...pkg, thoi_han_ngay: 0 }, { ...pkg, don_gia: -5 }, { ...pkg, dichvu_id: undefined }, { ...pkg, goi_id: 3 }]) {
    assert.equal(createPackageSchema.safeParse(body).success, false, JSON.stringify(body));
  }
});

test('updates are partial, strict and need at least one field', () => {
  assert.deepEqual(updateServiceSchema.parse({ trang_thai: 0 }), { trang_thai: 0 });
  assert.deepEqual(updatePackageSchema.parse({ so_buoi: 10, chinh_sach: '' }), { so_buoi: 10, chinh_sach: null });
  for (const body of [{}, { trang_thai: '0' }, { dichvu_id: 0 }, { ten_dich_vu: 'x', role: 'ADMIN' }]) assert.equal(updateServiceSchema.safeParse(body).success, false, JSON.stringify(body));
});

test('admin list queries include hidden rows, bind every value and escape LIKE wildcards', () => {
  assert.deepEqual(parseAdminQuery('services', {}), { page: 1, limit: 20 });
  assert.deepEqual(parseAdminQuery('packages', { search: ' Gói   An ', trang_thai: '0', service_id: '3', page: '2', limit: '5' }), { search: 'Gói An', trang_thai: 0, service_id: 3, page: 2, limit: 5 });
  for (const [kind, q] of [['services', { limit: '101' }], ['services', { service_id: '1' }], ['packages', { category_id: '1' }], ['services', { trang_thai: 'all' }], ['services', { sort: 'x' }]]) {
    assert.throws(() => parseAdminQuery(kind, q), { status: 400 });
  }
  for (const id of ['0', 'abc', '-1', '2147483648']) assert.throws(() => parseAdminId(id), { status: 400 });
  const sql = buildAdminListQuery('services', { search: '50%_off', trang_thai: 0, category_id: 2 });
  assert.match(sql.list, /WHERE s\.ten_dich_vu LIKE \? ESCAPE '!' AND s\.trang_thai = \? AND s\.danhmuc_id = \? ORDER BY s\.dichvu_id ASC LIMIT \? OFFSET \?$/);
  assert.deepEqual(sql.values, ['%50!%!_off%', 0, 2]);
  assert.equal(buildAdminListQuery('packages', {}).list.includes('WHERE'), false);
  assert.throws(() => buildAdminListQuery('users', {}));
});

test('service layer maps repository outcomes to HTTP errors', async () => {
  const repo = memoryCatalogAdminRepository(), admin = createCatalogAdminService(repo);
  const created = await admin.create('services', createServiceSchema.parse(service));
  assert.equal(created.dichvu_id, 1); assert.equal(created.trang_thai, 1); assert.equal(created.ten_danh_muc, 'Massage');
  await rejects(admin.create('services', createServiceSchema.parse({ ...service, ten_dich_vu: 'massage THƯ GIÃN' })), 409, 'DUPLICATE_NAME');
  await rejects(admin.create('services', createServiceSchema.parse({ ...service, danhmuc_id: 99 })), 400, 'CATEGORY_NOT_FOUND');
  await rejects(admin.create('packages', createPackageSchema.parse({ ...pkg, dichvu_id: 99 })), 400, 'SERVICE_NOT_FOUND');
  const p = await admin.create('packages', createPackageSchema.parse(pkg));
  assert.equal(p.ten_dich_vu, 'Massage thư giãn');
  await admin.create('services', createServiceSchema.parse({ ...service, ten_dich_vu: 'Đá nóng' }));
  repo.soldPackages.add(p.goi_id);
  await rejects(admin.update('packages', String(p.goi_id), { dichvu_id: 2 }), 409, 'PACKAGE_IN_USE');
  assert.equal((await admin.update('packages', String(p.goi_id), { don_gia: '2500000', trang_thai: 0 })).trang_thai, 0);
  await rejects(admin.update('services', '99', { trang_thai: 0 }), 404, 'NOT_FOUND');
  await rejects(admin.detail('packages', '99'), 404, 'NOT_FOUND');
  assert.equal((await admin.list('services', { trang_thai: '1' })).pagination.total, 2);
});
