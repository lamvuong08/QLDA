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
import { cancelOrderBody, confirmPaymentBody, customerSearchQuery, listMyOrdersQuery, listOrdersQuery, orderIdParams, staffPackageOrderBody } from './orders.validation.js';

function validateOrderInput(source, schema) {
  return (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const result = schema.safeParse(req[source]);
    if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu truy vấn đơn hàng không hợp lệ');
    req.validated = { [source]: result.data };
    next();
  };
}

export function createOrdersRoutes({ pool, authenticate, mailer }) {
  const router = Router();
  const customer = authorize(ROLES.CUSTOMER);
  const staff = authorize(ROLES.STAFF);
  // QLDA-51: quay le tan (STAFF) va quan tri (ADMIN) theo doi trang thai thanh toan cua moi don.
  const counter = authorize(ROLES.STAFF, ROLES.ADMIN);
  const anyRole = authorize(ROLES.CUSTOMER, ROLES.STAFF, ROLES.ADMIN);
  const controller = createOrdersController(createOrdersService({
    db: pool,
    runInTransaction: work => runInTransaction(pool, work),
    ordersRepository,
    paymentsRepository,
    mailer,
  }));

  router.post('/packages', authenticate, staff, validate(staffPackageOrderBody), controller.createPackage);
  router.post('/:id/cancel', authenticate, counter, validateOrderInput('params', orderIdParams),
    validate(cancelOrderBody), controller.cancel);
  router.post('/:id/confirm-payment', authenticate, staff, validateOrderInput('params', orderIdParams),
    validate(confirmPaymentBody), controller.confirmPayment);
  router.get('/', authenticate, counter, validateOrderInput('query', listOrdersQuery), controller.listAll);
  // QLDA-52: phai dang ky truoc '/:id'.
  router.get('/customers', authenticate, counter, validateOrderInput('query', customerSearchQuery), controller.searchCustomers);
  router.get('/my', authenticate, customer, validateOrderInput('query', listMyOrdersQuery), controller.listMine);
  // Khach chi doc don cua minh (service tra 404 cho don nguoi khac); STAFF/ADMIN doc moi don.
  router.get('/:id', authenticate, anyRole, validateOrderInput('params', orderIdParams), controller.getById);
  return router;
}
