import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../middlewares/authorize.js';
import { AppError } from '../../utils/AppError.js';
import { sendSuccess } from '../../utils/response.js';
import { localDateIsValid } from '../appointments/appointment-time.js';
import { daysInclusive } from './reports.period.js';
import { createReportsService } from './reports.service.js';

export const MAX_REPORT_DAYS = 366;
const date = z.string().refine(localDateIsValid);
export const reportQuery = z.strictObject({ from: date, to: date })
  .refine(({ from, to }) => from <= to);

/** QLDA-24 (YC07): GET /api/admin/reports/summary, ADMIN only. */
export function createReportsRoutes({ repository, authenticate }) {
  const router = Router(), service = createReportsService(repository);
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.get('/summary', authenticate, authorize('ADMIN'), async (req, res) => {
    const query = reportQuery.safeParse(req.query);
    if (!query.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Chọn từ ngày và đến ngày hợp lệ (YYYY-MM-DD)');
    }
    if (daysInclusive(query.data.from, query.data.to) > MAX_REPORT_DAYS) {
      throw new AppError(400, 'REPORT_RANGE_TOO_LARGE', `Khoảng thời gian báo cáo tối đa là ${MAX_REPORT_DAYS} ngày`);
    }
    sendSuccess(res, await service.summary(query.data));
  });
  return router;
}
