const { closeHttpServer, createShutdownHandler } = require('../src/server');
const logger = require('../src/utils/logger');

describe('graceful shutdown', () => {
  const originalExitCode = process.exitCode;

  afterEach(() => {
    process.exitCode = originalExitCode;
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test('waits for HTTP closure and MongoDB disconnection', async () => {
    let finishHttpClose;
    let finishDatabaseClose;
    const events = [];
    const server = {
      close: jest.fn((callback) => {
        finishHttpClose = () => {
          events.push('http');
          callback();
        };
      }),
    };
    const disconnectDatabase = jest.fn(
      () =>
        new Promise((resolve) => {
          finishDatabaseClose = () => {
            events.push('database');
            resolve();
          };
        }),
    );
    const shutdown = createShutdownHandler(server, disconnectDatabase);
    const shutdownPromise = shutdown('SIGTERM');

    expect(shutdown('SIGINT')).toBe(shutdownPromise);
    expect(server.close).toHaveBeenCalledTimes(1);
    expect(disconnectDatabase).not.toHaveBeenCalled();
    finishHttpClose();
    await Promise.resolve();

    expect(disconnectDatabase).toHaveBeenCalledTimes(1);
    finishDatabaseClose();
    await shutdownPromise;

    expect(events).toEqual(['http', 'database']);
  });

  test('logs HTTP closure failure, continues disconnecting, and sets a failing exit code', async () => {
    const closeError = new Error('close failed');
    const disconnectDatabase = jest.fn().mockResolvedValue();
    const logError = jest.spyOn(logger, 'error').mockImplementation(() => {});
    const server = {
      close: (callback) => callback(closeError),
    };

    await createShutdownHandler(server, disconnectDatabase)('SIGTERM');

    expect(logError).toHaveBeenCalledWith(
      { err: closeError },
      'Failed to close HTTP server',
    );
    expect(disconnectDatabase).toHaveBeenCalledTimes(1);
    expect(process.exitCode).toBe(1);
  });

  test('logs database disconnection failure and sets a failing exit code', async () => {
    const databaseError = new Error('database disconnect failed');
    const disconnectDatabase = jest.fn().mockRejectedValue(databaseError);
    const logError = jest.spyOn(logger, 'error').mockImplementation(() => {});
    const server = {
      close: (callback) => callback(),
    };

    await createShutdownHandler(server, disconnectDatabase)('SIGTERM');

    expect(logError).toHaveBeenCalledWith(
      { err: databaseError },
      'Failed to close MongoDB connection',
    );
    expect(process.exitCode).toBe(1);
  });

  test('closes lingering HTTP connections only after the grace period', async () => {
    jest.useFakeTimers();
    let finishClose;
    const server = {
      close: (callback) => {
        finishClose = callback;
      },
      closeAllConnections: jest.fn(),
    };

    const closePromise = closeHttpServer(server);

    jest.advanceTimersByTime(29_999);
    expect(server.closeAllConnections).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(server.closeAllConnections).toHaveBeenCalledTimes(1);

    finishClose();
    await closePromise;
  });
});
