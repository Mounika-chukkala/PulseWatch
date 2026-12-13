const { env } = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const createApp = require('./app');
const { startScheduler, stopScheduler } = require('./jobs/scheduler');
const logger = require('./utils/logger');

const HTTP_SHUTDOWN_GRACE_MS = 30_000;

function closeHttpServer(server) {
  return new Promise((resolve, reject) => {
    const closeTimer = setTimeout(() => {
      server.closeAllConnections?.();
    }, HTTP_SHUTDOWN_GRACE_MS);
    closeTimer.unref?.();

    const finish = (error) => {
      clearTimeout(closeTimer);
      if (error) reject(error);
      else resolve();
    };

    try {
      server.close(finish);
    } catch (error) {
      finish(error);
    }
  });
}

function createShutdownHandler(server, closeDatabase = disconnectDatabase) {
  let shutdownPromise;

  return (signal) => {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    logger.info({ signal }, 'Shutting down');
    shutdownPromise = (async () => {
      let failed = false;

      try {
        await closeHttpServer(server);
      } catch (error) {
        failed = true;
        logger.error({ err: error }, 'Failed to close HTTP server');
      }

      try {
        await closeDatabase();
      } catch (error) {
        failed = true;
        logger.error({ err: error }, 'Failed to close MongoDB connection');
      }

      if (failed) {
        process.exitCode = 1;
      }
    })();

    return shutdownPromise;
  };
}

async function startServer() {
  await connectDatabase(env.MONGODB_URI);
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'PulseWatch API listening');
  });

  if (env.NODE_ENV !== 'test') {
    startScheduler();
  }

  const shutdown = createShutdownHandler(server, async () => {
    stopScheduler();
    await disconnectDatabase();
  });

  process.on('SIGTERM', (signal) => {
    void shutdown(signal);
  });
  process.on('SIGINT', (signal) => {
    void shutdown(signal);
  });

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    logger.fatal({ err }, 'Failed to start PulseWatch API');
    process.exitCode = 1;
  });
}

module.exports = { startServer, closeHttpServer, createShutdownHandler };
