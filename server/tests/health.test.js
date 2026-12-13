const request = require('supertest');
const createApp = require('../src/app');
const healthService = require('../src/services/healthService');

jest.mock('../src/services/healthService');

describe('GET /health', () => {
  const app = createApp();

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('returns health details when MongoDB is connected', async () => {
    healthService.getHealth.mockReturnValue({
      status: 'ok',
      uptime: 12.5,
      db: 'connected',
    });

    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      uptime: 12.5,
      db: 'connected',
    });
  });

  test('returns degraded health when MongoDB is disconnected', async () => {
    healthService.getHealth.mockReturnValue({
      status: 'degraded',
      uptime: 12.5,
      db: 'disconnected',
    });

    const response = await request(app).get('/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: 'degraded',
      uptime: 12.5,
      db: 'disconnected',
    });
  });
});
