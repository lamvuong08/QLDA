import assert from 'node:assert/strict';
import test from 'node:test';
import { createApiClient } from '../src/services/apiClient.ts';
import { catalogErrorMessage, createAdminCatalogApi } from '../src/features/admin-catalog/catalog.api.ts';
import { formatCatalogPrice, optionLabel, validateCatalogEntry } from '../src/features/admin-catalog/catalog.ts';
import { adminPackagesPath, adminServicesPath, matchAdminCatalog } from '../src/features/admin-catalog/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';

const service = {
  dichvu_id: 12, danhmuc_id: 3, ten_danh_muc: 'Dưỡng sinh', danh_muc_trang_thai: 1,
  ten_dich_vu: 'Gội đầu dưỡng sinh', don_gia: '280000.50', thoi_luong: 45, trang_thai: 1,
  mo_ta_ngan: null, mo_ta_chi_tiet: 'Mô tả đầy đủ', loi_ich: 'Thư giãn',
  quy_trinh: 'Các bước', luu_y: ' Lưu ý cũ ', hinh_anh: 'https://example.test/service.jpg',
};
const treatmentPackage = {
  goi_id: 7, dichvu_id: 12, ten_dich_vu: service.ten_dich_vu, dich_vu_trang_thai: 0,
  ten_goi: 'Gói 4 buổi', don_gia: '990000.00', so_buoi: 4, thoi_han_ngay: 60,
  mo_ta: 'Mô tả gói', chinh_sach: 'Dùng trong giờ mở cửa', hinh_anh: null, trang_thai: 0,
};
const options = [{ id: 3, name: 'Dưỡng sinh', visible: true }, { id: 12, name: service.ten_dich_vu, visible: false }];
const form = values => new Map(Object.entries(values));
const ok = (data, extra = {}, status = 200) => Response.json({ success: true, message: 'Thành công', data, ...extra }, { status });
const page = (data, current, total, limit = 20) => ok(data, {
  pagination: { page: current, limit, total, total_pages: Math.ceil(total / limit) },
});

function mockApi(handle) {
  const calls = [];
  const request = createApiClient({
    baseUrl: 'https://spa.example.test/api',
    fetcher: async (input, init) => {
      const url = new URL(input);
      const path = url.pathname.replace(/^\/api/, '');
      const call = { path, url, method: init.method, body: init.body ? JSON.parse(init.body) : undefined, init };
      calls.push(call);
      if (path === '/auth/csrf') return ok({ csrf_token: 'mock-csrf' });
      return handle(call);
    },
  });
  return { api: createAdminCatalogApi(request), calls };
}

test('service validation matches API limits and supports optional content and DECIMAL prices', () => {
  const values = { name: ' Gội đầu dưỡng sinh ', categoryId: '3', price: '280000.50', minutes: '1440', visible: 'on' };
  const { details, errors } = validateCatalogEntry('services', form(values), options);
  assert.deepEqual(errors, {});
  assert.equal(details.categoryId, 3);
  assert.equal(details.name, service.ten_dich_vu);
  assert.equal(details.price, '280000.50');
  assert.equal(details.description, '');
  assert.equal(details.visible, true);
  assert.equal(formatCatalogPrice(details.price), '280.000,5 đ');

  for (const [field, value] of [
    ['name', ' '], ['name', 'a'.repeat(151)], ['categoryId', '99'], ['price', '0.00'], ['price', '1.001'],
    ['price', '10000000000000'], ['minutes', '0'], ['minutes', '1441'], ['description', 'a'.repeat(501)],
    ['detailedDescription', 'a'.repeat(5001)], ['image', 'ftp://example.test/a.jpg'],
  ]) {
    const invalid = validateCatalogEntry('services', form({ ...values, [field]: value }), options);
    assert.equal(invalid.details, null);
    assert.deepEqual(Object.keys(invalid.errors), [field]);
  }
});

test('package validation requires a linked service, sessions, price and validity days', () => {
  const values = { name: 'Gói 4 buổi', serviceId: '12', sessions: '4', price: '990000', validityDays: '60', policy: 'Chính sách' };
  const { details, errors } = validateCatalogEntry('packages', form(values), options);
  assert.deepEqual(errors, {});
  assert.equal(details.serviceId, 12);
  assert.equal(details.validityDays, 60);
  assert.equal(details.policy, values.policy);
  assert.equal(details.visible, false);
  for (const [field, value] of [['serviceId', '999'], ['sessions', '1'], ['sessions', '1001'], ['validityDays', ''], ['validityDays', '3651']]) {
    const invalid = validateCatalogEntry('packages', form({ ...values, [field]: value }), options);
    assert.equal(invalid.details, null);
    assert.deepEqual(Object.keys(invalid.errors), [field]);
  }
});

test('lists both resources using backend filters and pagination and gets categories from API', async () => {
  const { api, calls } = mockApi(({ path }) => {
    if (path === '/admin/categories') return ok([{ danhmuc_id: 3, ten_danh_muc: 'Dưỡng sinh', trang_thai: 0 }]);
    if (path === '/admin/services') return page([service], 2, 21);
    assert.equal(path, '/admin/packages');
    return page([treatmentPackage], 1, 1);
  });
  const categories = await api.options('services');
  const services = await api.list('services', { search: '  Gội & da  ', status: 1, parentId: 3, page: 2 });
  const packages = await api.list('packages', { status: 0, parentId: 12, page: 1 });
  assert.equal(optionLabel(categories[0]), 'Dưỡng sinh (Đã ẩn)');
  assert.deepEqual(Object.fromEntries(calls[1].url.searchParams), {
    page: '2', limit: '20', search: 'Gội & da', trang_thai: '1', category_id: '3',
  });
  assert.deepEqual(Object.fromEntries(calls[2].url.searchParams), {
    page: '1', limit: '20', trang_thai: '0', service_id: '12',
  });
  assert.equal(services.pagination.total_pages, 2);
  assert.equal(services.entries[0].price, '280000.50');
  assert.equal(packages.entries[0].id, 7);
  assert.equal(packages.entries[0].serviceVisible, false);
  assert.equal(packages.entries[0].visible, false);
});

test('package options fetch all pages of services including hidden records', async () => {
  const firstPage = Array.from({ length: 100 }, (_, index) => ({ ...service, dichvu_id: index + 1 }));
  const { api, calls } = mockApi(({ path, url }) => {
    assert.equal(path, '/admin/services');
    const current = Number(url.searchParams.get('page'));
    return page(current === 1 ? firstPage : [{ ...service, dichvu_id: 101, trang_thai: 0 }], current, 101, 100);
  });
  const services = await api.options('packages');
  assert.equal(services.length, 101);
  assert.equal(services[100].id, 101);
  assert.match(optionLabel(services[100]), /Đã ẩn/);
  assert.deepEqual(calls.map(({ url }) => url.search), ['?page=1&limit=100', '?page=2&limit=100']);
});

test('an exact displayed code uses the detail API and still respects the filters', async () => {
  const { api, calls } = mockApi(({ path }) => path === '/admin/services/12' ? ok(service) : page([], 1, 0));
  const found = await api.list('services', { search: 'dv12', status: 1, page: 1 });
  const filtered = await api.list('services', { search: 'DV12', status: 0, page: 1 });
  assert.equal(found.entries[0].id, 12);
  assert.deepEqual(filtered.entries, []);
  assert.deepEqual(calls.map(call => call.path), ['/admin/services/12', '/admin/services/12', '/admin/services']);
});

test('service create, partial edit, hide and show use cookie and CSRF with the supported fields', async () => {
  const { api, calls } = mockApi(({ method }) => ok(service, {}, method === 'POST' ? 201 : 200));
  const entry = await api.detail('services', 12);
  assert.equal(entry.detailedDescription, 'Mô tả đầy đủ');
  const details = validateCatalogEntry('services', form({
    name: 'Dịch vụ mới', categoryId: '3', price: '123.45', minutes: '40', detailedDescription: 'Nội dung',
    benefits: 'Lợi ích', process: 'Quy trình', notes: 'Lưu ý', visible: 'on',
  }), options).details;
  await api.create(details);
  assert.equal(await api.update(entry, { ...entry, minutes: 50, notes: entry.notes.trim(), price: '0280000.50' }), true);
  assert.equal(await api.update(entry, entry), false);
  await api.setVisibility(entry, false);
  await api.setVisibility(entry, true);
  assert.deepEqual(calls.filter(call => call.path !== '/auth/csrf').map(({ method, path, body }) => [method, path, body]), [
    ['GET', '/admin/services/12', undefined],
    ['POST', '/admin/services', {
      danhmuc_id: 3, ten_dich_vu: 'Dịch vụ mới', thoi_luong: 40, don_gia: '123.45', trang_thai: 1, hinh_anh: null,
      mo_ta_ngan: null, mo_ta_chi_tiet: 'Nội dung', loi_ich: 'Lợi ích', quy_trinh: 'Quy trình', luu_y: 'Lưu ý',
    }],
    ['PATCH', '/admin/services/12', { thoi_luong: 50 }],
    ['PATCH', '/admin/services/12', { trang_thai: 0 }],
    ['PATCH', '/admin/services/12', { trang_thai: 1 }],
  ]);
  for (const call of calls.filter(call => call.body)) {
    assert.equal(call.init.credentials, 'include');
    assert.equal(call.init.headers['X-CSRF-Token'], 'mock-csrf');
  }
});

test('package detail, create, edit and visibility use separate validity and policy fields', async () => {
  const { api, calls } = mockApi(({ method }) => ok(treatmentPackage, {}, method === 'POST' ? 201 : 200));
  const entry = await api.detail('packages', 7);
  assert.equal(entry.validityDays, 60);
  assert.equal(entry.policy, treatmentPackage.chinh_sach);
  await api.create(entry);
  await api.update(entry, { ...entry, validityDays: 90, policy: '', visible: true });
  await api.setVisibility(entry, true);
  await api.setVisibility(entry, false);
  assert.deepEqual(calls.filter(call => call.path !== '/auth/csrf').map(({ method, path, body }) => [method, path, body]), [
    ['GET', '/admin/packages/7', undefined],
    ['POST', '/admin/packages', {
      dichvu_id: 12, ten_goi: 'Gói 4 buổi', so_buoi: 4, don_gia: '990000.00', thoi_han_ngay: 60,
      trang_thai: 0, mo_ta: 'Mô tả gói', chinh_sach: treatmentPackage.chinh_sach, hinh_anh: null,
    }],
    ['PATCH', '/admin/packages/7', { thoi_han_ngay: 90, chinh_sach: null, trang_thai: 1 }],
    ['PATCH', '/admin/packages/7', { trang_thai: 1 }],
    ['PATCH', '/admin/packages/7', { trang_thai: 0 }],
  ]);
});

test('HTTP and network errors keep their meaning and a failed write is not replayed', async () => {
  const cases = [
    [400, 'VALIDATION_ERROR', /Dữ liệu không hợp lệ/], [401, 'UNAUTHORIZED', /đăng nhập lại/],
    [403, 'FORBIDDEN', /không có quyền/], [404, 'NOT_FOUND', /Không tìm thấy/],
    [409, 'DUPLICATE_NAME', /đã được sử dụng/], [409, 'PACKAGE_IN_USE', /đã có đơn hàng/],
    [500, 'INTERNAL_ERROR', /Hệ thống/], [0, 'NETWORK_ERROR', /Không thể kết nối/],
  ];
  for (const [status, code, message] of cases) {
    const { api, calls } = mockApi(() => {
      if (status === 0) throw new Error('Connection refused');
      return Response.json({ success: false, code }, { status });
    });
    await assert.rejects(api.setVisibility({ section: 'packages', id: 7 }, true), error => {
      assert.equal(error.status, status);
      assert.equal(error.code, code);
      assert.match(catalogErrorMessage(error), message);
      return true;
    });
    assert.equal(calls.filter(call => call.method === 'PATCH').length, 1);
  }
});

test('only Admin retains either catalog route as a login destination', () => {
  assert.equal(matchAdminCatalog(adminServicesPath), 'services');
  assert.equal(matchAdminCatalog(adminPackagesPath), 'packages');
  assert.equal(matchAdminCatalog('/dich-vu'), null);
  for (const path of [adminServicesPath, adminPackagesPath]) {
    assert.equal(loginDestination(path, 'ADMIN'), path);
    assert.equal(loginDestination(path, 'CUSTOMER'), '/ho-so');
    assert.equal(loginDestination(path, 'STAFF'), '/nhan-vien');
  }
});
