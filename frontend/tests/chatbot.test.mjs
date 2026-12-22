import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatActionLink, chatIdentity, chatMockEnabled, suggestions } from '../src/features/chatbot/chatbotModel.ts';
import { mockChatReply, outsideReply } from '../src/features/chatbot/chatbotMock.ts';
import { isCustomerPage } from '../src/features/chatbot/customerNavigation.ts';
import { listBookableServices } from '../src/features/booking/booking.api.ts';
import { createApiClient } from '../src/services/apiClient.ts';

const service = {
  id: '21', title: 'Massage thư giãn', categoryLabel: 'Massage', duration: 65, price: '310.000 ₫',
};
const packageItem = { id: 'an-nhien', name: 'An nhiên', price: '1.990.000 ₫', sessions: 5, minutesPerSession: 60 };
const reply = question => mockChatReply(question, [packageItem], async () => [service]);

test('guest and customer identities are distinct, and hidden roles and restoration have no identity', () => {
  assert.equal(chatIdentity('loading', null), null);
  assert.equal(chatIdentity('error', null), null);
  assert.equal(chatIdentity('anonymous', null), 'guest');
  assert.notEqual(chatIdentity('authenticated', { role: 'CUSTOMER', user_id: 1 }),
    chatIdentity('authenticated', { role: 'CUSTOMER', user_id: 2 }));
  for (const role of ['ADMIN', 'STAFF']) assert.equal(chatIdentity('authenticated', { role, user_id: 1 }), null);
});

test('customer navigation includes commerce and appointments but excludes authentication and workspaces', () => {
  for (const path of ['/', '/dich-vu/', '/dich-vu/21', '/goi-lieu-trinh/an-nhien', '/dat-lich/xac-nhan', '/lich-hen/1', '/ho-so', '/don-hang/1']) {
    assert.equal(isCustomerPage(path), true, path);
  }
  for (const path of ['/dang-nhap', '/dang-ky', '/quen-mat-khau', '/dat-lai-mat-khau', '/nhan-vien', '/quan-tri/tai-khoan', '/dat-lich/khac']) {
    assert.equal(isCustomerPage(path), false, path);
  }
});

test('production mock requires explicit opt-in', () => {
  assert.equal(chatMockEnabled(false), false);
  assert.equal(chatMockEnabled(false, 'true'), true);
  assert.equal(chatMockEnabled(false, 'yes'), false);
  assert.equal(chatMockEnabled(true), true);
  assert.equal(chatMockEnabled(true, 'false'), false);
});

test('Vietnamese questions use supplied catalog prices, durations and package info', async () => {
  for (const question of ['Giá massage thư giãn?', 'MASSAGE THU GIAN bao lâu?', 'Đặt lịch massage thư giãn']) {
    assert.deepEqual((await reply(question)).services, [service]);
  }
  const packageReply = await reply('Gói An nhiên giá bao nhiêu?');
  assert.match(packageReply.text, /5 buổi, 60 phút\/buổi/);
  assert.match(packageReply.text, /1\.990\.000/);
  assert.equal(chatActionLink(packageReply.actions[0]).href, '/goi-lieu-trinh/an-nhien');
  for (const question of suggestions) assert.notEqual(await reply(question), outsideReply, question);
});

test('general booking, medical and unrelated questions have safe responses', async () => {
  const booking = await reply('Hướng dẫn đặt lịch');
  assert.equal(chatActionLink(booking.actions[0]).href, '/dich-vu');
  assert.equal((await reply('Massage chữa bệnh đau lưng được không?')).kind, 'medical');
  assert.match((await reply('Xin chào An Mộc Spa')).text, /^Chào bạn/);
  assert.equal(await reply('Thời tiết hôm nay thế nào?'), outsideReply);
  assert.equal(await reply('Giá vé máy bay?'), outsideReply);
  assert.match((await reply('Chính sách hủy lịch')).text, /đủ điều kiện/);
  assert.match((await reply('Thanh toán tại spa')).text, /tại quầy/);
});

test('navigation uses current service paths and rejects unsafe identifiers', () => {
  assert.equal(chatActionLink({ kind: 'service', id: service.id }).href, '/dich-vu/21');
  assert.equal(chatActionLink({ kind: 'booking', id: service.id }).href, '/dat-lich?service=21');
  for (const id of ['../21', '21&date=a', 'https://example.org', '//example.org']) {
    assert.equal(chatActionLink({ kind: 'booking', id }), null);
    assert.equal(chatActionLink({ kind: 'package', id }), null);
  }
});

test('catalog failure propagates and an aborted chat catalog read cancels the HTTP request', async () => {
  const failure = new Error('catalog unavailable');
  await assert.rejects(mockChatReply('Giá massage', [], async () => { throw failure; }), failure);
  const controller = new AbortController();
  const request = createApiClient({
    baseUrl: 'http://localhost/api',
    fetcher: (_url, { signal }) => new Promise((_resolve, reject) => {
      assert.ok(signal);
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }),
  });
  const result = listBookableServices(request, controller.signal);
  controller.abort();
  await assert.rejects(result, { name: 'AbortError' });
});
