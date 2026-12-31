import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectCatalogCategory,
  resolveServiceImageSource,
  selectPackageImageKey,
  selectServiceImageKey,
} from '../src/features/catalog/catalogImageKey.ts';

test('custom database imageUrl always takes top priority over keyword or category fallback', () => {
  assert.deepEqual(
    resolveServiceImageSource({
      id: '3',
      title: 'Massage đá nóng',
      categoryLabel: 'Massage trị liệu',
      imageUrl: 'https://cdn.anmoc.test/custom-hot-stone.webp',
    }),
    { kind: 'custom', url: 'https://cdn.anmoc.test/custom-hot-stone.webp' },
  );
});

test('every keyword resolves to its expected image key with or without Vietnamese diacritics and matches whole words only', () => {
  // Massage keywords (accented & unaccented)
  assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Massage', title: 'Massage đá nóng' }), 'massage-hot-stone');
  assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Massage', title: 'Massage da nong' }), 'massage-hot-stone');
  for (const title of ['Trị liệu cổ chuyên biệt', 'Ấn huyệt vai', 'Thư giãn gáy', 'Massage co vai gay']) {
    assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Massage', title }), 'massage-neck-shoulder', title);
  }
  assert.equal(selectServiceImageKey({ id: 2, categoryLabel: 'Massage', title: 'Massage thư giãn' }), 'massage');
  assert.equal(selectServiceImageKey({ id: 2, categoryLabel: 'Massage', title: 'Massage toan than' }), 'massage');

  // Whole-word check: substrings like "cong", "ngoai", "dang" must NOT match "co", "vai", or "da nong"
  assert.equal(
    selectServiceImageKey({ id: 1, categoryLabel: 'Massage', title: 'Liệu pháp công sở đăng ký' }),
    'massage-hot-stone', // id 1 % 3 === 1 in ['massage', 'massage-hot-stone', 'massage-neck-shoulder'], proving "công" did NOT match "cổ"
  );

  // Skincare keywords (accented & unaccented)
  assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Chăm sóc da', title: 'Chăm sóc da chuyên sâu' }), 'skincare-deep');
  assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Chăm sóc da', title: 'Cham soc da chuyen sau' }), 'skincare-deep');
  assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Chăm sóc da', title: 'Chăm sóc da dịu nhẹ' }), 'skincare-gentle');
  assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Chăm sóc da', title: 'Cham soc da diu nhe' }), 'skincare-gentle');
  assert.equal(selectServiceImageKey({ id: 2, categoryLabel: 'Chăm sóc da', title: 'Chăm sóc da cơ bản' }), 'skincare');
  assert.equal(selectServiceImageKey({ id: 2, categoryLabel: 'Chăm sóc da', title: 'Cham soc da co ban' }), 'skincare');

  // Hair keywords (accented & unaccented)
  assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Gội đầu', title: 'Gội đầu thảo mộc' }), 'hair-herbal');
  assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Chăm sóc tóc', title: 'U toc thao duoc' }), 'hair-herbal');
  assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Gội đầu', title: 'Gội đầu thư giãn' }), 'hair-relax');
  assert.equal(selectServiceImageKey({ id: 1, categoryLabel: 'Gội đầu', title: 'Goi dau thu gian' }), 'hair-relax');
  assert.equal(selectServiceImageKey({ id: 2, categoryLabel: 'Gội đầu', title: 'Gội đầu dưỡng sinh' }), 'hair-spa');
  assert.equal(selectServiceImageKey({ id: 2, categoryLabel: 'Chăm sóc tóc', title: 'Goi dau duong sinh' }), 'hair-spa');

  // "thư giãn" in Massage vs Hair resolves to two different images because category is checked FIRST
  const massageRelax = selectServiceImageKey({ id: 5, categoryLabel: 'Massage trị liệu', title: 'Liệu pháp thư giãn' });
  const hairRelax = selectServiceImageKey({ id: 5, categoryLabel: 'Gội đầu & tóc', title: 'Liệu pháp thư giãn' });
  assert.equal(massageRelax, 'massage');
  assert.equal(hairRelax, 'hair-relax');
  assert.notEqual(massageRelax, hairRelax);
});

test('the 9 canonical services across Massage, Skincare, and Hair produce 9 distinct image keys', () => {
  const sampleServices = [
    { id: '1', categoryLabel: 'Massage', title: 'Massage thư giãn' },
    { id: '2', categoryLabel: 'Massage', title: 'Massage đá nóng' },
    { id: '3', categoryLabel: 'Massage', title: 'Massage cổ vai gáy' },
    { id: '4', categoryLabel: 'Chăm sóc da', title: 'Chăm sóc da cơ bản' },
    { id: '5', categoryLabel: 'Chăm sóc da', title: 'Chăm sóc da chuyên sâu' },
    { id: '6', categoryLabel: 'Chăm sóc da', title: 'Chăm sóc da dịu nhẹ' },
    { id: '7', categoryLabel: 'Gội đầu dưỡng sinh', title: 'Gội đầu dưỡng sinh' },
    { id: '8', categoryLabel: 'Gội đầu dưỡng sinh', title: 'Gội đầu thư giãn' },
    { id: '9', categoryLabel: 'Chăm sóc tóc', title: 'Gội đầu thảo mộc' },
  ];

  const keys = sampleServices.map(service => selectServiceImageKey(service));
  assert.equal(keys.length, 9);
  assert.equal(new Set(keys).size, 9);
});

test('consecutive package IDs in the same category produce distinct keys and package keys never collide with service keys', () => {
  const allServiceKeys = new Set([
    'massage',
    'massage-hot-stone',
    'massage-neck-shoulder',
    'skincare',
    'skincare-deep',
    'skincare-gentle',
    'hair-spa',
    'hair-herbal',
    'hair-relax',
  ]);

  for (const categoryName of ['Massage trị liệu', 'Chăm sóc da mặt', 'Gội đầu & chăm sóc tóc']) {
    const first = selectPackageImageKey({ id: '10', categoryName });
    const second = selectPackageImageKey({ id: '11', categoryName });
    assert.notEqual(first, second, categoryName);
    assert.equal(allServiceKeys.has(first), false);
    assert.equal(allServiceKeys.has(second), false);
  }
});

test('repeated calls are deterministic and unknown categories or non-numeric IDs never throw', () => {
  assert.equal(detectCatalogCategory('Tắm trắng thảo mộc'), 'skincare');
  assert.equal(detectCatalogCategory(''), 'skincare');
  assert.equal(detectCatalogCategory(null), 'skincare');

  const weirdService = { id: 'svc-non-numeric', categoryLabel: 'Danh mục mới lạ', title: 'Liệu pháp đặc biệt' };
  const weirdPackage = { id: 'pkg-abc', categoryName: undefined };

  const firstServiceKey = selectServiceImageKey(weirdService);
  const firstPackageKey = selectPackageImageKey(weirdPackage);

  for (let i = 0; i < 10; i += 1) {
    assert.equal(selectServiceImageKey(weirdService), firstServiceKey);
    assert.equal(selectPackageImageKey(weirdPackage), firstPackageKey);
  }

  assert.ok(['skincare', 'skincare-deep', 'skincare-gentle'].includes(firstServiceKey));
  assert.ok(['package-skincare-1', 'package-skincare-2'].includes(firstPackageKey));
  assert.doesNotThrow(() => selectServiceImageKey({ id: NaN, categoryLabel: null, title: null }));
  assert.doesNotThrow(() => selectPackageImageKey({ id: '', categoryName: null }));
});
