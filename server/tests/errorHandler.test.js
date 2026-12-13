const request = require('supertest');
const express = require('express');
const ApiError = require('../src/utils/ApiError');
const { notFoundHandler, errorHandler } = require('../src/middleware/errorHandler');

function createErrorApp() {
  const app = express();
  app.use(express.json());
  app.get('/test-error', (req, res, next) => {
    next(new ApiError(400, 'INVALID_INPUT', 'Invalid input', { field: 'name' }));
  });
  app.get('/unexpected-error', () => {
    throw new Error('private database details');
  });
  app.post('/json', (req, res) => res.json({ data: req.body }));
  app.get('/cast', () => {
    const error = new Error('Cast to ObjectId failed');
    error.name = 'CastError';
    throw error;
  });
  app.get('/duplicate', () => {
    const error = new Error('E11000 duplicate key');
    error.code = 11000;
    throw error;
  });
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe('error responses', () => {
  test('returns a consistent not-found envelope', async () => {
    const response = await request(createErrorApp()).get('/missing');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  test('preserves expected ApiError fields', async () => {
    const response = await request(createErrorApp()).get('/test-error');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'INVALID_INPUT',
        message: 'Invalid input',
        details: { field: 'name' },
      },
    });
  });

  test('hides unexpected error details', async () => {
    const response = await request(createErrorApp()).get('/unexpected-error');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('private database details');
  });

  test('returns a 400 error envelope for malformed JSON', async () => {
    const response = await request(createErrorApp())
      .post('/json')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'BAD_REQUEST',
        message: 'Malformed JSON request body',
      },
    });
  });

  test('returns 400 for invalid database ids', async () => {
    const response = await request(createErrorApp()).get('/cast');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('returns 409 when a unique index rejects a write', async () => {
    const response = await request(createErrorApp()).get('/duplicate');

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        code: 'CONFLICT',
        message: 'That value is already in use',
      },
    });
  });
});
