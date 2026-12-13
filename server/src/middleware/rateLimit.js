const { rateLimit } = require('express-rate-limit');

function buildLimiter({ limit, windowMs }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    handler: (req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Try again later.',
        },
      });
    },
  });
}

const apiLimiter = buildLimiter({
  limit: 2000,
  windowMs: 15 * 60 * 1000,
});

const authLimiter = buildLimiter({
  limit: 20,
  windowMs: 15 * 60 * 1000,
});

module.exports = { apiLimiter, authLimiter };
