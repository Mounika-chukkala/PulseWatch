const { DEV_JWT_SECRET, parseEnv } = require('../src/config/env');

const defaults = {
  NODE_ENV: 'development',
  PORT: 3000,
  MONGODB_URI: 'mongodb://127.0.0.1:27017/pulsewatch',
  LOG_LEVEL: 'info',
  JWT_SECRET: DEV_JWT_SECRET,
  JWT_EXPIRES_IN: '1d',
  BCRYPT_ROUNDS: 10,
  CORS_ORIGIN: 'http://localhost:5173',
  FAILURE_THRESHOLD: 3,
  RECOVERY_THRESHOLD: 2,
  ALLOW_PRIVATE_TARGETS: false,
  MAX_SERVICES_PER_USER: 20,
  CHECK_CONCURRENCY: 10,
  SCHEDULER_TICK_MS: 10000,
};

describe('parseEnv', () => {
  test('applies defaults to a valid minimal environment', () => {
    expect(parseEnv({})).toEqual(defaults);
  });

  test('parses valid environment values', () => {
    expect(
      parseEnv({
        NODE_ENV: 'test',
        PORT: '4000',
        MONGODB_URI: 'mongodb://localhost:27017/test?replicaSet=rs0',
        LOG_LEVEL: 'debug',
        JWT_SECRET: 'test-jwt-secret-that-is-long-enough',
        JWT_EXPIRES_IN: '2h',
        BCRYPT_ROUNDS: '12',
        CORS_ORIGIN: 'http://localhost:8080',
        FAILURE_THRESHOLD: '4',
        RECOVERY_THRESHOLD: '3',
        ALLOW_PRIVATE_TARGETS: 'true',
        MAX_SERVICES_PER_USER: '5',
        CHECK_CONCURRENCY: '2',
        SCHEDULER_TICK_MS: '5000',
      }),
    ).toEqual({
      NODE_ENV: 'test',
      PORT: 4000,
      MONGODB_URI: 'mongodb://localhost:27017/test?replicaSet=rs0',
      LOG_LEVEL: 'debug',
      JWT_SECRET: 'test-jwt-secret-that-is-long-enough',
      JWT_EXPIRES_IN: '2h',
      BCRYPT_ROUNDS: 12,
      CORS_ORIGIN: 'http://localhost:8080',
      FAILURE_THRESHOLD: 4,
      RECOVERY_THRESHOLD: 3,
      ALLOW_PRIVATE_TARGETS: true,
      MAX_SERVICES_PER_USER: 5,
      CHECK_CONCURRENCY: 2,
      SCHEDULER_TICK_MS: 5000,
    });
  });

  test('rejects invalid environment values', () => {
    expect(() => parseEnv({ NODE_ENV: 'invalid', PORT: '0' })).toThrow(
      'Invalid environment configuration',
    );
  });

  test('does not default MONGODB_URI in production', () => {
    expect(() => parseEnv({ NODE_ENV: 'production' })).toThrow(
      'MONGODB_URI is required in production',
    );
  });

  test('requires a non-default JWT secret in production', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/pulsewatch',
      }),
    ).toThrow('JWT_SECRET is required in production');

    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/pulsewatch',
        JWT_SECRET: DEV_JWT_SECRET,
      }),
    ).toThrow('development default');
  });

  test('uses the local MongoDB default outside production', () => {
    expect(parseEnv({ NODE_ENV: 'development' }).MONGODB_URI).toBe(
      'mongodb://127.0.0.1:27017/pulsewatch',
    );
  });

  test('treats the string false as false', () => {
    expect(parseEnv({ ALLOW_PRIVATE_TARGETS: 'false' }).ALLOW_PRIVATE_TARGETS).toBe(false);
    expect(parseEnv({ ALLOW_PRIVATE_TARGETS: 'true' }).ALLOW_PRIVATE_TARGETS).toBe(true);
  });
});
