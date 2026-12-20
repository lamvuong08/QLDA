import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createTokens } from '../../src/utils/jwt.js';
import { config, memoryRepository } from '../helpers/memory.js';

const date = '2031-07-04';
const clock = () => Date.parse('2031-07-03T08:00:00+07:00');

test('public availability maps a live slot to the API contract without a database connection', async () => {
  const pool = {
    async execute(sql) {
      if (sql.includes('FROM dichvu s')) return [[{ id: 7, durationMinutes: 60, price: '200000.00' }]];
      if (sql.includes('FROM lichlamviec')) return [[{ staffId: 1, starts: '09:15:00', ends: '10:30:00' }]];
      assert.match(sql, /FROM lichhen/);
      return [[]];
    },
  };
  const api = request(createApp({ config, pool, repository: memoryRepository(), mailer: { enabled: false }, appointmentClock: clock }));
  const response = await api.get('/api/services/7/available-slots').query({ date }).expect(200);
  assert.deepEqual(response.body.data, {
    serviceId: 7, date, timeZone: 'Asia/Ho_Chi_Minh', durationMinutes: 60, price: '200000.00',
    slots: [{ time: '09:30', startAt: date + 'T09:30:00+07:00', endAt: date + 'T10:30:00+07:00' }],
  });
});

test('invalid booking input and missing authentication fail before persistence', async () => {
  const repo = memoryRepository();
  const customer = await repo.create({ email: 'qlda92-api@example.test' });
  const auth = 'Bearer ' + createTokens(config).sign(customer);
  const pool = { execute: async () => assert.fail('invalid request touched persistence') };
  const api = request(createApp({ config, pool, repository: repo, mailer: { enabled: false }, appointmentClock: clock }));
  const booking = { serviceId: 7, date, time: '09:00' };
  await api.get('/api/services/7/available-slots?date=2031-02-29').expect(400);
  await api.post('/api/appointments').set('Idempotency-Key', randomUUID()).send(booking).expect(401);
  await api.post('/api/appointments').set('Authorization', auth).set('Idempotency-Key', 'invalid').send(booking).expect(400);
  const result = await api.post('/api/appointments').set('Authorization', auth)
    .set('Idempotency-Key', randomUUID()).send({ ...booking, time: '09:15' }).expect(400);
  assert.equal(result.body.code, 'VALIDATION_ERROR');
});
