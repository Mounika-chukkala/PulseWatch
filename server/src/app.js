const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { env } = require('./config/env');
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const incidentRoutes = require('./routes/incidentRoutes');
const metricsRoutes = require('./routes/metricsRoutes');
const statusRoutes = require('./routes/statusRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const { requireAuth } = require('./middleware/auth');
const { apiLimiter } = require('./middleware/rateLimit');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',')
        .map((value) => value.trim())
        .filter(Boolean),
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.use('/health', healthRoutes);
  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/services', requireAuth, serviceRoutes);
  app.use('/api/incidents', requireAuth, incidentRoutes);
  app.use('/api/metrics', requireAuth, metricsRoutes);
  app.use('/api/notifications', requireAuth, notificationRoutes);
  app.use('/api/status', statusRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
