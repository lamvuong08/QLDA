import { createControls } from './modules/faq/controls.js';
import { createChatbotAdminRoutes } from './modules/faq/chatbot-admin.routes.js';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { createUserRepository } from './modules/auth/user.repository.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createUserService } from './modules/auth/user.service.js';
import { createControllers } from './modules/auth/auth.controller.js';
import { createAuthRoutes } from './modules/auth/auth.routes.js';
import { createTokens } from './utils/jwt.js';
import { createCookieSession } from './services/cookie-session.js';
import { createAuthenticate } from './middlewares/authenticate.js';
import { createDocsRouter } from './routes/docs.js';
import { requestLogger, writeRequestLog } from './middlewares/requestLogger.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { AppError } from './utils/AppError.js';
import { createCatalogRepository } from './modules/catalog/catalog.repository.js';
import { createAppointmentsRoutes } from './modules/appointments/appointments.routes.js';
import { createOrdersRoutes } from './modules/orders/orders.routes.js';
import { createCatalogRoutes } from './modules/catalog/catalog.routes.js';
import { createCatalogAdminRepository } from './modules/catalog/catalog.admin.repository.js';
import { createCatalogAdminRoutes } from './modules/catalog/catalog.admin.routes.js';
import { createAdminRepository } from './modules/admin/admin.repository.js';
import { createAdminRoutes } from './modules/admin/admin.routes.js';
import { createShiftsRepository } from './modules/time-slots/shifts.repository.js';
import { createShiftsRoutes, createStaffShiftsRoutes } from './modules/time-slots/shifts.routes.js';
import { createChatRoutes, createChatServiceFromEnv } from './modules/ai-chat/ai-chat.routes.js';
import { createReportsRepository } from './modules/reports/reports.repository.js';
import { createReportsRoutes } from './modules/reports/reports.routes.js';

export function createApp({
  config,
  pool,
  mailer,
  repository = createUserRepository(pool),
  catalogRepository = createCatalogRepository(pool),
  catalogAdminRepository = createCatalogAdminRepository(pool),
  adminRepository = createAdminRepository(pool),
  shiftsRepository = createShiftsRepository(pool),
  reportsRepository = createReportsRepository(pool),
  chatbotControls = createControls(pool, config.db?.database),
  chatbotAdminService,
  adminHash,
  testRoutes,
  appointmentClock,
  // QLDA-33: injectable chat service for tests; default reads CHATBOT_ENABLED / LLM_* from the environment.
  chat = createChatServiceFromEnv({ pool }),
  logRequest = config.nodeEnv === 'test' ? undefined : writeRequestLog,
}) {
  const tokens = createTokens(config);
  const cookies = createCookieSession(config, tokens);
  const authenticate = createAuthenticate({ repository, tokens, cookies });
  const auth = createAuthService({ repository, tokens, mailer, config });
  const users = createUserService(repository);
  const app = express();
  app.disable('x-powered-by');
  // QLDA-58: behind Nginx on the same host, rate limits must count the visitor's IP, not 127.0.0.1.
  app.set('trust proxy', 'loopback');
  if (logRequest) app.use(requestLogger(logRequest));
  app.use(helmet());
  if (config.nodeEnv !== 'production') app.use('/api/docs', createDocsRouter());
  app.use((_req, res, next) => { res.vary('Origin'); next(); });
  app.use(cors({ origin: (origin, done) => done(null, origin === config.corsOrigin), credentials: true }));
  app.options('/api/{*path}', (_req, res) => res.sendStatus(204));
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', cookies.prepare, cookies.protect);
  app.use('/api', (req, res, next) => {
    if (req.path.startsWith('/auth/') || req.path.startsWith('/users/')) res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' }, message: 'API đang hoạt động' }));
  app.use('/api', createAuthRoutes({ controllers: createControllers(auth, users, cookies), authenticate, config, cookies }));
  app.use('/api', createCatalogRoutes(catalogRepository, config));
  app.use('/api/admin', createCatalogAdminRoutes({ repository: catalogAdminRepository, authenticate }));
  app.use('/api/admin', createChatbotAdminRoutes({ pool, authenticate, controls: chatbotControls, service: chatbotAdminService }));
  app.use('/api/admin/users', createAdminRoutes({ repository: adminRepository, authenticate, hash: adminHash }));
  app.use('/api/admin/reports', createReportsRoutes({ repository: reportsRepository, authenticate }));
  app.use('/api/admin/shifts', createShiftsRoutes({ repository: shiftsRepository, authenticate, clock: appointmentClock }));
  app.use('/api/staff/shifts', createStaffShiftsRoutes({ repository: shiftsRepository, authenticate, clock: appointmentClock }));
  app.use('/api', createAppointmentsRoutes({ pool, authenticate, config, clock: appointmentClock }));
  app.use('/api/orders', createOrdersRoutes({ pool, authenticate, mailer }));
  app.use('/api', createChatRoutes({ service: chat.service, rateLimitPerMinute: chat.config?.rateLimitPerMinute }));
  // Injected ONLY by the automated tests: no production debug/RBAC endpoints.
  if (config.nodeEnv === 'test' && testRoutes) testRoutes(app, authenticate);
  app.use((_req, _res) => { throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đường dẫn yêu cầu'); });
  app.use(errorHandler);
  return app;
}
