import { Router } from 'express';
import { pool } from '../../config/database.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { ROLES } from '../orders/orders.constants.js';
import { ordersRepository } from '../orders/orders.repository.js';
import { createPaymentsController } from './payments.controller.js';
import { paymentsRepository } from './payments.repository.js';
import { createPaymentsService } from './payments.service.js';
import { listMyPaymentsQuery, listPaymentsQuery, paymentIdParams } from './payments.validation.js';

const paymentsService = createPaymentsService({ db: pool, paymentsRepository, ordersRepository });
const controller = createPaymentsController(paymentsService);

const { CUSTOMER, STAFF, ADMIN } = ROLES;

// Chi doc: thu tien tai quay ghi nhan qua POST /api/orders/:id/confirm-payment.
export const paymentsRouter = Router();

paymentsRouter.use(authenticate);

paymentsRouter.get(
  '/',
  authorize(STAFF, ADMIN),
  validate({ query: listPaymentsQuery }),
  controller.listAll,
);
paymentsRouter.get(
  '/my',
  authorize(CUSTOMER),
  validate({ query: listMyPaymentsQuery }),
  controller.listMine,
);
// Moi vai tro (service kiem tra quyen so huu cua khach)
paymentsRouter.get('/:id', validate({ params: paymentIdParams }), controller.getById);
