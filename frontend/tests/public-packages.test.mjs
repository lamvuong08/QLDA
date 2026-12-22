import assert from 'node:assert/strict';
import test from 'node:test';
import { createPublicPackagesApi, mapApiPackageToTreatmentPackage } from '../src/features/packages/packages.api.ts';
import { createApiClient } from '../src/services/apiClient.ts';

const row = {
  goi_id: 91, ten_goi: 'Gói chăm sóc 5 buổi', mo_ta: null, so_buoi: 5, don_gia: '1500000.50', thoi_han_ngay: 90,
  chinh_sach: 'Mua gói tại quầy', hinh_anh: null, dichvu_id: 8, ten_dich_vu: 'Chăm sóc da', thoi_luong: 60,
  danhmuc_id: 2, ten_danh_muc: 'Chăm sóc da',
};
const success = (data, pagination) => Response.json({ success: true, message: 'OK', data, ...(pagination && { pagination }) });
const apiUsing = fetcher => createPublicPackagesApi(createApiClient({ baseUrl: 'https://spa.test/api', fetcher }));

test('public package mapper reads contract fields and keeps missing optional fields empty', () => {
  assert.deepEqual(mapApiPackageToTreatmentPackage(row), {
    id: '91', name: 'Gói chăm sóc 5 buổi', description: null, sessions: 5, priceValue: 1500000.5, validityDays: 90,
    policy: 'Mua gói tại quầy', image: null, serviceId: '8', serviceName: 'Chăm sóc da', minutesPerSession: 60,
    categoryId: '2', categoryName: 'Chăm sóc da',
  });
  assert.equal(mapApiPackageToTreatmentPackage({ ...row, thoi_han_ngay: undefined }).validityDays, null);
  for (const don_gia of ['', 0, '-1', null, '1.234', '1e3']) {
    assert.throws(() => mapApiPackageToTreatmentPackage({ ...row, don_gia }), { code: 'INVALID_RESPONSE' });
  }
});

test('home reads a single page of three and list supports a second page and zero results', async () => {
  const calls = [];
  const api = apiUsing(async (raw, init) => {
    const url = new URL(raw);
    calls.push(url.search);
    assert.equal(url.pathname, '/api/packages');
    assert.equal(init.method, 'GET');
    const page = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    return success(page === 3 ? [] : [row], { page, limit, total: page === 3 ? 0 : 13, total_pages: page === 3 ? 0 : Math.ceil(13 / limit) });
  });
  assert.equal((await api.list(1, 3)).items.length, 1);
  assert.deepEqual(await api.list(2, 12), { items: [mapApiPackageToTreatmentPackage(row)], page: 2, totalPages: 2 });
  assert.equal((await api.list(3, 12)).items.length, 0);
  assert.deepEqual(calls, ['?page=1&limit=3', '?page=2&limit=12', '?page=3&limit=12']);
});

test('chat catalog reads successive API pages and keeps the IDs from the later page', async () => {
  const queriedPages = [];
  const api = apiUsing(async raw => {
    const { searchParams } = new URL(raw);
    const page = Number(searchParams.get('page'));
    queriedPages.push(page);
    assert.equal(searchParams.get('limit'), '100');
    const items = page === 1 ? Array.from({ length: 100 }, (_, index) => ({ ...row, goi_id: index + 1 })) : [{ ...row, goi_id: 101 }];
    return success(items, { page, limit: 100, total: 101, total_pages: 2 });
  });
  const items = await api.listAll();
  assert.equal(items.length, 101);
  assert.equal(items.at(-1).id, '101');
  assert.deepEqual(queriedPages, [1, 2]);
});

test('detail is available without any list request; legacy slugs and bad IDs skip the network', async () => {
  const requests = [];
  const api = apiUsing(async raw => {
    requests.push(new URL(raw).pathname);
    return success(row);
  });
  for (const id of ['an-nhien', '0', '-1', '1e1', '2147483648']) await assert.rejects(api.detail(id), { status: 404 });
  assert.deepEqual(requests, []);
  assert.equal((await api.detail('91')).id, '91');
  assert.deepEqual(requests, ['/api/packages/91']);
  await assert.rejects(api.detail('92'), { code: 'INVALID_RESPONSE' });
});

test('package errors and cancellation reach the caller without fallback catalog data', async () => {
  for (const status of [400, 404, 429, 500]) {
    const api = apiUsing(async () => Response.json({ success: false, code: 'FAIL' }, { status }));
    await assert.rejects(api.detail('91'), { status });
  }
  const controller = new AbortController();
  const api = apiUsing((_raw, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }));
  const pending = api.listAll(controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});
