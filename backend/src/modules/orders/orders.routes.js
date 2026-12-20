import { Router } from 'express';
import { runInTransaction } from '../../config/database.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { AppError } from '../../utils/AppError.js';
import { paymentsRepository } from '../payments/payments.repository.js';
import { ROLES } from './orders.constants.js';
import { createOrdersController } from './orders.controller.js';
import { ordersRepository } from './orders.repository.js';
import { createOrdersService } from './orders.service.js';
import { confirmPaymentBody, listMyOrdersQuery, orderIdParams, staffPackageOrderBody } from './orders.validation.js';

function validateOrderInput(source, schema) {
  return (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const result = schema.safeParse(req[source]);
    if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu truy vấn đơn hàng không hợp lệ');
    req.validated = { [source]: result.data };
    next();
  };
}

export function createOrdersRoutes({ pool, authenticate }) {
  const router = Router();
  const customer = authorize(ROLES.CUSTOMER);
  const staff = authorize(ROLES.STAFF);
  const controller = createOrdersController(createOrdersService({
    db: pool,
    runInTransaction: work => runInTransaction(pool, work),
    ordersRepository,
    paymentsRepository,
  }));

  router.post('/packages', authenticate, staff, validate(staffPackageOrderBody), controller.createPackage);
  router.post('/:id/confirm-payment', authenticate, staff, validateOrderInput('params', orderIdParams),
    validate(confirmPaymentBody), controller.confirmPayment);
  router.get('/my', authenticate, customer, validateOrderInput('query', listMyOrdersQuery), controller.listMine);
  router.get('/:id', authenticate, customer, validateOrderInput('params', orderIdParams), controller.getById);
  return router;
}
