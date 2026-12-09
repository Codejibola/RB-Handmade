import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { checkEnv, env } from './src/config/env.js';
import { pool } from './src/config/db.js';
import { setupDatabase } from './src/db/migrate.js';
import { errorHandler, notFoundApi } from './src/middleware/error.js';
import { uploadRoot } from './src/middleware/upload.js';

import authRoutes from './src/routes/auth.routes.js';
import categoriesRoutes from './src/routes/categories.routes.js';
import customRequestsRoutes from './src/routes/customRequests.routes.js';
import heroRoutes from './src/routes/hero.routes.js';
import journalRoutes from './src/routes/journal.routes.js';
import ordersRoutes from './src/routes/orders.routes.js';
import paymentsRoutes from './src/routes/payments.routes.js';
import productsRoutes from './src/routes/products.routes.js';
import settingsRoutes from './src/routes/settings.routes.js';
import statsRoutes from './src/routes/stats.routes.js';
import uploadsRoutes from './src/routes/uploads.routes.js';

const root = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // behind Render/Railway/Nginx, so rate limits see the real visitor IP
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'self'"],
          upgradeInsecureRequests: env.isProd ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(cookieParser());

  // Mounted BEFORE express.json(): the webhook needs the untouched raw body to verify Paystack's signature.
  app.use('/api/payments', paymentsRoutes);

  app.use(express.json({ limit: '200kb' }));
  app.use((req, _res, next) => {
    req.body ??= {}; // Express 5 leaves body undefined when a request has none
    next();
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/categories', categoriesRoutes);
  app.use('/api/products', productsRoutes);
  app.use('/api/orders', ordersRoutes);
  app.use('/api/custom-requests', customRequestsRoutes);
  app.use('/api/journal', journalRoutes);
  app.use('/api/hero', heroRoutes);
  app.use('/api/stats', statsRoutes);
  app.use('/api/uploads', uploadsRoutes);
  app.use('/api', notFoundApi);

  app.use('/uploads', express.static(uploadRoot, { maxAge: '30d', immutable: true }));
  app.use(express.static(path.join(root, 'public'), { extensions: ['html'] }));
  app.use((_req, res) => res.status(404).sendFile(path.join(root, 'public', '404.html')));

  app.use(errorHandler);
  return app;
}

// Start listening only when run directly (`npm start`), not when imported by tests.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkEnv();
  await setupDatabase();
  const server = createApp().listen(env.port, () => {
    console.log(`RB Handmade is running at ${env.baseUrl} (port ${env.port})`);
    console.log(`Owner admin: ${env.baseUrl}/admin`);
  });
  const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
