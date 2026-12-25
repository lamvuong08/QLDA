import { Router } from 'express';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import swaggerUi from 'swagger-ui-dist';

const assets = swaggerUi.getAbsoluteFSPath();
const docs = fileURLToPath(new URL('../../../docs/03-design/api/', import.meta.url));

export function createDocsRouter() {
  const router = Router();
  router.get('/', (_req, res) => res.type('html').send(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>An Mộc Spa API</title>
  <link rel="stylesheet" href="/api/docs/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="/api/docs/swagger-ui-bundle.js" defer></script>
  <script src="/api/docs/swagger-ui-standalone-preset.js" defer></script>
  <script src="/api/docs/init.js" defer></script>
</body>
</html>`));
  for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js', 'swagger-ui-standalone-preset.js']) {
    router.get('/' + file, (_req, res) => res.sendFile(join(assets, file)));
  }
  for (const file of ['account.openapi.json', 'service-catalog.openapi.json', 'appointments.openapi.json', 'orders.openapi.yaml', 'chatbot-admin.openapi.json']) {
    router.get('/' + file, (_req, res) => res.sendFile(join(docs, file)));
  }
  router.get('/init.js', (_req, res) => res.type('js').send(`SwaggerUIBundle({
  dom_id: '#swagger-ui',
  urls: [
    { url: '/api/docs/account.openapi.json', name: 'Tài khoản và phân quyền' },
    { url: '/api/docs/service-catalog.openapi.json', name: 'Danh mục, dịch vụ và gói' },
    { url: '/api/docs/appointments.openapi.json', name: 'Khung giờ và lịch hẹn' },
    { url: '/api/docs/chatbot-admin.openapi.json', name: 'Quản trị chatbot' },
    { url: '/api/docs/orders.openapi.yaml', name: 'Đơn hàng của khách' }
  ],
  presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
  layout: 'StandaloneLayout',
  supportedSubmitMethods: ['get'],
  persistAuthorization: false,
  queryConfigEnabled: false,
  validatorUrl: null
});`));
  return router;
}
