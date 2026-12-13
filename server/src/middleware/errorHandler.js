const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

function notFoundHandler(req, res, next) {
  next(new ApiError(404, 'NOT_FOUND', 'Route not found'));
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err && (err.code === 11000 || err.code === 11001)) {
    return res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'That value is already in use',
      },
    });
  }

  if (err && err.name === 'CastError') {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid id',
      },
    });
  }

  const isExpected = err instanceof ApiError;
  const isMalformedJson =
    err instanceof SyntaxError && err.status === 400 && err.type === 'entity.parse.failed';
  const status = isExpected ? err.status : isMalformedJson ? 400 : 500;
  const body = {
    error: {
      code: isExpected ? err.code : isMalformedJson ? 'BAD_REQUEST' : 'INTERNAL_SERVER_ERROR',
      message: isExpected
        ? err.message
        : isMalformedJson
          ? 'Malformed JSON request body'
          : 'An unexpected error occurred',
    },
  };

  if (isExpected && err.details !== undefined) {
    body.error.details = err.details;
  }

  if (status >= 500) {
    logger.error({ err, method: req.method, path: req.path }, 'Request failed');
  }

  return res.status(status).json(body);
}

module.exports = { notFoundHandler, errorHandler };
