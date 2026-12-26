import { Router } from 'express';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { sendSuccess } from '../../utils/response.js';
import { createShiftsService } from './shifts.service.js';
import { createShiftsSchema, leaveSchema, updateShiftSchema } from './shifts.validation.js';

// Mounted at /api/admin/shifts, ADMIN only.
export function createShiftsRoutes({ repository, authenticate, clock }) {
  const router = Router(), service = createShiftsService({ repository, clock });
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.use(authenticate, authorize('ADMIN'));
  router.get('/', async (req, res) => sendSuccess(res, await service.list(req.query)));
  router.post('/', validate(createShiftsSchema), async (req, res) => sendSuccess(res, await service.create(req.body), 'Đã tạo ca làm việc', 201));
  router.get('/:id/leave', async (req, res) => sendSuccess(res, await service.leavePlan(req.params.id)));
  router.post('/:id/leave', validate(leaveSchema), async (req, res) => sendSuccess(res, await service.grantLeave(req.params.id, req.body), 'Đã cho nghỉ'));
  router.patch('/:id', validate(updateShiftSchema), async (req, res) => sendSuccess(res, await service.update(req.params.id, req.body), 'Đã cập nhật ca làm việc'));
  return router;
}

// Mounted at /api/staff/shifts, STAFF only. Read-only; staff see only their own shifts.
export function createStaffShiftsRoutes({ repository, authenticate, clock }) {
  const router = Router(), service = createShiftsService({ repository, clock });
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.use(authenticate, authorize('STAFF'));
  router.get('/', async (req, res) => sendSuccess(res, await service.listOwn(req.user.id, req.query)));
  return router;
}
