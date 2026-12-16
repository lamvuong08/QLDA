import assert from 'node:assert/strict';
import test from 'node:test';
import { filterCatalog, saveCatalogEntry, setCatalogVisibility, validateCatalogEntry } from '../src/features/admin-catalog/catalog.ts';
import { adminPackagesPath, adminServicesPath, matchAdminCatalog } from '../src/features/admin-catalog/routes.ts';
import { loginDestination } from '../src/features/auth/authorization.ts';

const service = {
  section: 'services', id: 'DV01', name: 'Gội đầu dưỡng sinh', category: 'Dưỡng sinh',
  minutes: 45, price: 280000, description: 'Chăm sóc tóc', visible: true,
};
const treatmentPackage = {
  section: 'packages', id: 'GL01', name: 'Thư thái 4 buổi', serviceId: service.id,
  sessions: 4, price: 990000, policy: '', visible: true,
};
const entries = [service, treatmentPackage];
const form = values => new Map(Object.entries(values));

test('catalog search combines the current section with code or Vietnamese name', () => {
  assert.deepEqual(filterCatalog(entries, 'services', '  GOI DAU '), [service]);
  assert.deepEqual(filterCatalog(entries, 'packages', 'gl01'), [treatmentPackage]);
  assert.deepEqual(filterCatalog(entries, 'packages', 'DV01'), []);
});

test('service validation requires valid category, price, duration and description', () => {
  const values = { name: ' Gội đầu dưỡng sinh ', category: 'Dưỡng sinh', price: '280000', minutes: '45', description: ' Chăm sóc tóc ', visible: 'on' };
  const { id, ...details } = service;
  assert.deepEqual(validateCatalogEntry('services', form(values), entries), { errors: {}, details });
  for (const [field, value] of [['name', ' '], ['category', 'khác'], ['price', '1.5'], ['minutes', '-1'], ['description', '']]) {
    const invalid = validateCatalogEntry('services', form({ ...values, [field]: value }), entries);
    assert.equal(invalid.details, null);
    assert.deepEqual(Object.keys(invalid.errors), [field]);
  }
});

test('package validation requires a known service and a positive whole number of sessions', () => {
  const values = { name: treatmentPackage.name, serviceId: 'DV01', sessions: '4', price: '990000' };
  const result = validateCatalogEntry('packages', form(values), entries);
  assert.deepEqual(result.errors, {});
  assert.equal(result.details.serviceId, service.id);
  assert.equal(result.details.policy, '');
  assert.equal(result.details.visible, false);
  const invalid = validateCatalogEntry('packages', form({ ...values, serviceId: 'GL01', sessions: '0', price: '9007199254740992' }), entries);
  assert.equal(invalid.details, null);
  assert.deepEqual(Object.keys(invalid.errors).sort(), ['price', 'serviceId', 'sessions']);
});

test('new records receive a distinct code, while edits and visibility changes retain links and data', () => {
  const { id, ...details } = service;
  const created = saveCatalogEntry(entries, { ...details, name: 'Dịch vụ mới' });
  assert.equal(created.at(-1).id, 'DV02');
  const edited = saveCatalogEntry(created, { ...details, name: 'Tên đã sửa' }, id);
  assert.deepEqual(edited[0], { ...service, name: 'Tên đã sửa' });
  const hidden = setCatalogVisibility(edited, id, false);
  assert.equal(hidden.length, created.length);
  assert.deepEqual(hidden[0], { ...edited[0], visible: false });
  assert.deepEqual(hidden[1], treatmentPackage);
  assert.deepEqual(setCatalogVisibility(hidden, id, true), edited);
  assert.equal(service.name, 'Gội đầu dưỡng sinh');
  assert.equal(service.visible, true);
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
