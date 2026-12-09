import { Router } from 'express';
import { ordersRouter } from '../modules/orders/orders.routes.js';
import { paymentsRouter } from '../modules/payments/payments.routes.js';

/** Tap hop route /api/<module>. */
export const apiRouter = Router();

apiRouter.use('/orders', ordersRouter);
apiRouter.use('/payments', paymentsRouter);
