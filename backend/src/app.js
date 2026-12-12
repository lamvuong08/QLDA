import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { createUserRepository } from './modules/auth/user.repository.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createUserService } from './modules/auth/user.service.js';
import { createControllers } from './modules/auth/auth.controller.js';
import { createAuthRoutes } from './modules/auth/auth.routes.js';
import { createTokens } from './utils/jwt.js';
import { createAuthenticate } from './middlewares/authenticate.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { AppError } from './utils/AppError.js';
import { createCatalogRepository } from './modules/catalog/catalog.repository.js';
import { createCatalogRoutes } from './modules/catalog/catalog.routes.js';
import { createAdminRepository } from './modules/admin/admin.repository.js';
import { createAdminRoutes } from './modules/admin/admin.routes.js';

export function createApp({ config, pool, mailer, repository = createUserRepository(pool), catalogRepository = createCatalogRepository(pool), adminRepository = createAdminRepository(pool), adminHash, testRoutes }) {
  const tokens = createTokens(config);
  const authenticate = createAuthenticate({ repository, tokens });
  const auth = createAuthService({ repository, tokens, mailer, config });
  const users = createUserService(repository);
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '32kb' }));
  app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' }, message: 'API đang hoạt động' }));
  app.use('/api', createAuthRoutes({ controllers: createControllers(auth, users), authenticate, config }));
  app.use('/api', createCatalogRoutes(catalogRepository));
  app.use('/api/admin/users', createAdminRoutes({ repository: adminRepository, authenticate, hash: adminHash }));
  // Injected ONLY by the automated tests: no production debug/RBAC endpoints.
  if (config.nodeEnv === 'test' && testRoutes) testRoutes(app, authenticate);
  app.use((_req, _res) => { throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đường dẫn yêu cầu'); });
  app.use(errorHandler);
  return app;
}
