import assert from 'node:assert/strict';
import test from 'node:test';
import { packageUsageSummary, packageValidityLabel } from '../src/features/packages/packagePresentation.ts';

test('An nhiên displays the illustrative validity provided in Figma', () => {
  const item = { sessions: 5, minutesPerSession: 60, validityDays: 90 };
  assert.equal(packageUsageSummary(item), '5 buổi · 60 phút/buổi · thời hạn minh họa 90 ngày');
  assert.equal(packageValidityLabel(item), 'Thời hạn minh họa: 90 ngày.');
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
