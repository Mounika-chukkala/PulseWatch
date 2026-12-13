const path = require('node:path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEFAULT_MONGODB_URI = 'mongodb://127.0.0.1:27017/pulsewatch';
const DEV_JWT_SECRET = 'pulsewatch-dev-secret-change-before-prod';

const boolFromEnv = (defaultValue) =>
  z.preprocess((value) => {
    if (value === undefined || value === '') return defaultValue;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  }, z.boolean());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MONGODB_URI: z.string().url().optional(),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  JWT_SECRET: z.string().min(32).optional(),
  JWT_EXPIRES_IN: z.string().min(1).default('1d'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(10),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  FAILURE_THRESHOLD: z.coerce.number().int().min(1).max(20).default(3),
  RECOVERY_THRESHOLD: z.coerce.number().int().min(1).max(20).default(2),
  ALLOW_PRIVATE_TARGETS: boolFromEnv(false),
  MAX_SERVICES_PER_USER: z.coerce.number().int().min(1).max(100).default(20),
  CHECK_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(10),
  SCHEDULER_TICK_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
});

function parseEnv(source = process.env) {
  const input = { ...source };

  if (input.JWT_SECRET === '') {
    delete input.JWT_SECRET;
  }

  if (input.MONGODB_URI === undefined && input.NODE_ENV !== 'production') {
    input.MONGODB_URI = DEFAULT_MONGODB_URI;
  }

  if (input.JWT_SECRET === undefined && input.NODE_ENV !== 'production') {
    input.JWT_SECRET = DEV_JWT_SECRET;
  }

  const result = envSchema.safeParse(input);

  if (!result.success) {
    const details = result.error.issues.map(({ path: issuePath, message }) => ({
      path: issuePath.join('.'),
      message,
    }));
    throw new Error(`Invalid environment configuration: ${JSON.stringify(details)}`);
  }

  if (result.data.NODE_ENV === 'production' && !result.data.MONGODB_URI) {
    throw new Error('Invalid environment configuration: MONGODB_URI is required in production');
  }

  if (result.data.NODE_ENV === 'production' && !result.data.JWT_SECRET) {
    throw new Error('Invalid environment configuration: JWT_SECRET is required in production');
  }

  if (result.data.NODE_ENV === 'production' && result.data.JWT_SECRET === DEV_JWT_SECRET) {
    throw new Error(
      'Invalid environment configuration: JWT_SECRET must not use the development default in production',
    );
  }

  return {
    ...result.data,
    MONGODB_URI: result.data.MONGODB_URI || DEFAULT_MONGODB_URI,
    JWT_SECRET: result.data.JWT_SECRET || DEV_JWT_SECRET,
  };
}

module.exports = {
  env: parseEnv(),
  parseEnv,
  DEV_JWT_SECRET,
};
