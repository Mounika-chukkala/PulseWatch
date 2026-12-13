const pino = require('pino');
const { env } = require('../config/env');

const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: ['req.headers.authorization', '*.password', '*.passwordHash', '*.token'],
    censor: '[REDACTED]',
  },
});

module.exports = logger;
