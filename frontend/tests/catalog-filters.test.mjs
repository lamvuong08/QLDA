import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyRanges, filterServices, validateServiceRanges } from '../src/features/catalog/filterServices.ts';
import { formatPrice } from '../src/features/catalog/format.ts';

const catalog = [
  { id: 'massage', title: 'Massage thư giãn', priceValue: 450000, duration: 60, categoryId: 'massage' },
  { id: 'skin', title: 'Chăm sóc da cơ bản', priceValue: 550000, duration: 75, categoryId: 'skin' },
  { id: 'hair', title: 'Gội đầu dưỡng sinh', priceValue: 280000, duration: 45, categoryId: 'hair' },
];
const ids = result => result.map(service => service.id);

test('empty search shows every service in the original order', () => {
  assert.deepEqual(ids(filterServices(catalog, '', 'all', emptyRanges)), ['massage', 'skin', 'hair']);
});

test('search ignores case, surrounding whitespace, Vietnamese marks and đ', () => {
  assert.deepEqual(ids(filterServices(catalog, '  GOI DAU  ', 'all', emptyRanges)), ['hair']);
  assert.deepEqual(ids(filterServices(catalog, 'CHĂM SÓC', 'all', emptyRanges)), ['skin']);
});

test('category and search intersect instead of overriding one another', () => {
  assert.deepEqual(ids(filterServices(catalog, '', 'skin', emptyRanges)), ['skin']);
  assert.deepEqual(filterServices(catalog, 'massage', 'skin', emptyRanges), []);
});

test('price and duration bounds are inclusive and combine', () => {
  const ranges = { minPrice: '280000', maxPrice: '450000', minDuration: '45', maxDuration: '60' };
  assert.deepEqual(ids(filterServices(catalog, '', 'all', ranges)), ['massage', 'hair']);
  assert.deepEqual(ids(filterServices(catalog, '', 'all', { ...ranges, minDuration: '60' })), ['massage']);
});

test('one-sided ranges work independently', () => {
  assert.deepEqual(ids(filterServices(catalog, '', 'all', { ...emptyRanges, maxPrice: '300000' })), ['hair']);
  assert.deepEqual(ids(filterServices(catalog, '', 'all', { ...emptyRanges, minDuration: '75' })), ['skin']);
});

test('unmatched queries return an empty result without mutating the source', () => {
  const before = structuredClone(catalog);
  assert.deepEqual(filterServices(catalog, 'không có dịch vụ này', 'all', emptyRanges), []);
  assert.deepEqual(catalog, before);
});

test('Massage matches only the massage service and works as a category', () => {
  assert.deepEqual(ids(filterServices(catalog, 'Massage', 'all', emptyRanges)), ['massage']);
  assert.deepEqual(ids(filterServices(catalog, '', 'massage', emptyRanges)), ['massage']);
  assert.deepEqual(filterServices(catalog, 'cham soc', 'massage', emptyRanges), []);
});

test('all filter conditions intersect, including the selected category', () => {
  const ranges = { minPrice: '400000', maxPrice: '600000', minDuration: '60', maxDuration: '75' };
  assert.deepEqual(ids(filterServices(catalog, 'CHAM SOC', 'skin', ranges)), ['skin']);
  assert.deepEqual(filterServices(catalog, '', 'hair', ranges), []);
});

test('optional bounds, zero and equal endpoints are valid', () => {
  assert.deepEqual(validateServiceRanges(emptyRanges), {});
  assert.deepEqual(validateServiceRanges({ minPrice: '0', maxPrice: '0', minDuration: '0', maxDuration: '0' }), {});
  assert.deepEqual(validateServiceRanges({ minPrice: '450000', maxPrice: '450000', minDuration: '60', maxDuration: '60' }), {});
});

test('each negative bound is rejected with an actionable field error', () => {
  for (const field of Object.keys(emptyRanges)) {
    assert.equal(validateServiceRanges({ ...emptyRanges, [field]: '-1' })[field], 'Giá trị không được âm.');
  }
});

test('reversed price and duration ranges identify the upper bound', () => {
  const errors = validateServiceRanges({ minPrice: '550000', maxPrice: '280000', minDuration: '75', maxDuration: '45' });
  assert.match(errors.maxPrice, /Giá đến/);
  assert.match(errors.maxDuration, /Thời lượng đến/);
});

test('invalid, nonfinite and fractional values cannot be applied', () => {
  for (const value of ['abc', 'Infinity', 'NaN', '1.5']) {
    assert.match(validateServiceRanges({ ...emptyRanges, minPrice: value }).minPrice, /số nguyên hợp lệ/);
  }
});

test('prices consistently use Vietnamese grouping and the existing currency label', () => {
  assert.equal(formatPrice(450000), '450.000 đ');
  assert.equal(formatPrice(1990000), '1.990.000 đ');
  assert.equal(formatPrice(0), '0 đ');
});
