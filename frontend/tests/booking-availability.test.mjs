import assert from 'node:assert/strict';
import test from 'node:test';
import { getAvailability, isFutureSlot, listBookingServices, resolveBookingService } from '../src/features/booking/availability.ts';

const date = '2026-12-14';
const row = (id, title) => ({ dichvu_id: id, ten_dich_vu: title, don_gia: '200000.00', thoi_luong: 30, hinh_anh: null });
const response = data => ({ status: 200, body: { success: true, message: 'OK', data } });

test('the booking catalog follows pagination and resolves legacy links to real service IDs', async () => {
  const calls = [];
  const services = await listBookingServices(async path => {
    calls.push(path);
    const page = calls.length;
    const result = response([row(page + 70, page === 1 ? 'Massage khác' : 'DEMO29 Massage thư giãn')]);
    result.body.pagination = { total_pages: 2 };
    return result;
  });
  assert.deepEqual(calls.map(path => new URL(path, 'http://localhost').searchParams.get('page')), ['1', '2']);
  assert.equal(resolveBookingService(services, 'massage', 'Massage thư giãn'), '72');
  assert.equal(resolveBookingService(services, '71'), '71');
  assert.equal(resolveBookingService(services, '999'), '');
  assert.equal(resolveBookingService([...services, { ...services[1], id: '73' }], 'massage', 'Massage thư giãn'), '');
});

test('availability uses the numeric service ID and local date, with only times returned by the API', async () => {
  const result = await getAvailability(async path => {
    assert.equal(path, '/services/72/available-slots?date=2026-12-14');
    return response({
      serviceId: 72, date, timeZone: 'Asia/Ho_Chi_Minh', durationMinutes: 60, price: '250000.00',
      slots: [{ time: '06:30' }, { time: '00:00' }, { time: '06:30' }]
    });
  }, '72', date);
  assert.deepEqual(result, { times: ['00:00', '06:30'], duration: 60, price: '250.000 đ' });
});

test('an empty availability response stays empty, while errors and unrelated responses fail', async () => {
  const data = { serviceId: 72, date, timeZone: 'Asia/Ho_Chi_Minh', durationMinutes: 30, price: '200000.00', slots: [] };
  assert.deepEqual((await getAvailability(async () => response(data), '72', date)).times, []);
  await assert.rejects(getAvailability(async () => { throw Error('Network'); }, '72', date), /Network/);
  await assert.rejects(getAvailability(async () => response({ ...data, date: '2026-12-15' }), '72', date), /Invalid/);
  await assert.rejects(getAvailability(async () => response({ ...data, serviceId: 71 }), '72', date), /Invalid/);
});

test('slot expiry uses Vietnam local time and ignores the old mock occupied list', () => {
  assert.equal(isFutureSlot(date, '11:00', new Date('2026-12-14T03:59:59Z')), true);
  assert.equal(isFutureSlot(date, '11:00', new Date('2026-12-14T04:00:00Z')), false);
  assert.equal(isFutureSlot(date, '11:15', new Date('2026-12-14T03:50:00Z')), false);
  assert.equal(isFutureSlot('2026-12-13', '22:00', new Date('2026-12-13T17:00:00Z')), false);
});
