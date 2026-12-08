import { Router } from 'express';
import { ordersRouter } from '../modules/orders/orders.routes.js';

/** Tap hop route /api/<module>. */
export const apiRouter = Router();

apiRouter.use('/orders', ordersRouter);
