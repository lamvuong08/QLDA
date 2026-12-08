import { Router } from 'express';
import { pool, runInTransaction } from '../../config/database.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { paymentsRepository } from '../payments/payments.repository.js';
import { ROLES } from './orders.constants.js';
import { createOrdersController } from './orders.controller.js';
import { ordersRepository } from './orders.repository.js';
import { createOrdersService } from './orders.service.js';
import {
  cancelOrderBody,
  confirmPaymentBody,
  createOrderBody,
  listMyOrdersQuery,
  listOrdersQuery,
  orderIdParams,
  purchasePackageBody,
} from './orders.validation.js';

const ordersService = createOrdersService({
  db: pool,
  runInTransaction,
  ordersRepository,
  paymentsRepository,
});
const controller = createOrdersController(ordersService);

const { CUSTOMER, STAFF, ADMIN } = ROLES;

export const ordersRouter = Router();

ordersRouter.use(authenticate);

// Khach
ordersRouter.post(
  '/',
  authorize(CUSTOMER),
  validate({ body: createOrderBody }),
  controller.create,
);
ordersRouter.post(
  '/packages',
  authorize(CUSTOMER),
  validate({ body: purchasePackageBody }),
  controller.purchasePackage,
);
ordersRouter.get(
  '/my',
  authorize(CUSTOMER),
  validate({ query: listMyOrdersQuery }),
  controller.listMine,
);

// Nhan vien / quan tri
ordersRouter.get(
  '/',
  authorize(STAFF, ADMIN),
  validate({ query: listOrdersQuery }),
  controller.listAll,
);
ordersRouter.post(
  '/:id/confirm-payment',
  authorize(STAFF, ADMIN),
  validate({ params: orderIdParams, body: confirmPaymentBody }),
  controller.confirmPayment,
);

// Moi vai tro (service kiem tra quyen so huu cua khach)
ordersRouter.get('/:id', validate({ params: orderIdParams }), controller.getById);
ordersRouter.post(
  '/:id/cancel',
  validate({ params: orderIdParams, body: cancelOrderBody }),
  controller.cancel,
);
