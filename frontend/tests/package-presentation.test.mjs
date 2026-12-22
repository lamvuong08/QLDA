import assert from 'node:assert/strict';
import test from 'node:test';
import { packageBookingHref, packageDetailHref, packagePrice, packageUsageSummary, packageValidityLabel, resolvePackageImage } from '../src/features/packages/packagePresentation.ts';

test('package usage displays the validity provided by the catalog', () => {
  const item = { sessions: 5, minutesPerSession: 60, validityDays: 90 };
  assert.equal(packageUsageSummary(item), '5 buổi · 60 phút/buổi · thời hạn 90 ngày');
  assert.equal(packageValidityLabel(item), 'Thời hạn sử dụng: 90 ngày.');
});

test('price formatting preserves a decimal and the booking URL uses the service ID', () => {
  const item = { id: '55', serviceId: '8', priceValue: 1500000.5 };
  assert.equal(packagePrice(item), '1.500.000,5 đ');
  assert.equal(packageDetailHref(item.id), '/goi-lieu-trinh/55');
  assert.equal(packageBookingHref(item), '/dat-lich?service=8');
});

test('images use the API origin for relative paths and reject unsupported URL schemes', () => {
  const resolve = image => resolvePackageImage(image, 'https://web.test', 'https://api.test/api');
  assert.equal(resolve('https://images.test/package.png'), 'https://images.test/package.png');
  assert.equal(resolve('/uploads/package.png'), 'https://api.test/uploads/package.png');
  assert.equal(resolve('uploads/package.png'), 'https://api.test/uploads/package.png');
  assert.equal(resolve(null), null);
  assert.equal(resolve('data:image/png;base64,x'), null);
});

test('unknown validity is not borrowed from another package', () => {
  for (const item of [
    { sessions: 6, minutesPerSession: 75, validityDays: null },
    { sessions: 4, minutesPerSession: 45, validityDays: null },
  ]) {
    assert.equal(packageUsageSummary(item), `${item.sessions} buổi · ${item.minutesPerSession} phút/buổi`);
    assert.equal(packageValidityLabel(item), 'Thời hạn sử dụng sẽ được cập nhật.');
    assert(!packageUsageSummary(item).includes('90'));
  }
});
