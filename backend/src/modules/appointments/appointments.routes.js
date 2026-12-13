import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { AppError } from '../../utils/AppError.js';
import { sendSuccess } from '../../utils/response.js';
import { localDateIsValid } from './appointment-time.js';
import { createAppointmentsService } from './appointments.service.js';

const id = z.number().int().min(1).max(2147483647);
const pathId = z.string().regex(/^\d+$/).transform(Number).pipe(id);
const date = z.string().refine(localDateIsValid);
const slotQuery = z.object({ date }).strict();
const booking = z.object({ serviceId: id, date, time: z.string().regex(/^(?:[01]\d|2[0-3]):(?:00|30)$/) }).strict();
const cancellation = z.object({ reason: z.string().trim().max(500).optional() }).strict();
const pagination = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(10000)).default(1),
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).default(20),
}).strict();

function parse(schema, input) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu đặt lịch không hợp lệ');
  return parsed.data;
}

export function createAppointmentsRoutes({ pool, authenticate, config, clock }) {
  const router = Router();
  const appointments = createAppointmentsService(pool, clock);
  const customer = [authenticate, authorize('CUSTOMER')];
  const limiter = max => rateLimit({
    windowMs: 60_000, limit: max, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { success: false, data: null, code: 'RATE_LIMITED', message: 'Quá nhiều yêu cầu, vui lòng thử lại sau' },
  });
  const reads = limiter(config.rateLimits?.appointmentReads ?? 120);
  const writes = limiter(config.rateLimits?.appointmentWrites ?? 30);
  const noStore = (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };

  const requireJson = (req, _res, next) => {
    if (!req.is('application/json')) throw new AppError(415, 'JSON_REQUIRED', 'Yêu cầu cần sử dụng JSON');
    next();
  };

  router.get('/services/:id/available-slots', noStore, reads, async (req, res) => {
    const serviceId = parse(pathId, req.params.id);
    const { date: requestedDate } = parse(slotQuery, req.query);
    sendSuccess(res, await appointments.availableSlots(serviceId, requestedDate));
  });
  router.use('/appointments', noStore);
  router.post('/appointments', writes, ...customer, requireJson, validate(booking), async (req, res) => {
    const key = parse(z.uuid(), req.get('Idempotency-Key'));
    const { created, appointment } = await appointments.book(req.user.id, req.body, key);
    if (created) res.location('/api/appointments/' + appointment.id);
    sendSuccess(res, appointment, created ? 'Đặt lịch thành công' : 'Đã ghi nhận yêu cầu trước đó', created ? 201 : 200);
  });
  router.get('/appointments', reads, ...customer, async (req, res) => {
    sendSuccess(res, await appointments.list(req.user.id, parse(pagination, req.query)));
  });
  router.get('/appointments/:id', reads, ...customer, async (req, res) => {
    sendSuccess(res, await appointments.detail(req.user.id, parse(pathId, req.params.id)));
  });
  router.post('/appointments/:id/cancel', writes, ...customer, requireJson, validate(cancellation), async (req, res) => {
    sendSuccess(res, await appointments.cancel(req.user.id, parse(pathId, req.params.id), req.body.reason || undefined), 'Đã hủy lịch');
  });
  return router;
}
