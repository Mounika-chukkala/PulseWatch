const request = require('supertest');
const createApp = require('../src/app');
const Incident = require('../src/models/Incident');
const Service = require('../src/models/Service');
const { processCheckResult } = require('../src/services/incidentService');
const { clearCollections, startMemoryDb, stopMemoryDb } = require('./memoryDb');

const app = createApp();

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function register(email, name = 'Asha') {
  const response = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
  });
  expect(response.status).toBe(201);
  expect(response.body.data.user.passwordHash).toBeUndefined();
  return response.body.data;
}

async function createMonitor(token, overrides = {}) {
  const response = await request(app)
    .post('/api/services')
    .set(auth(token))
    .send({
      name: 'Example',
      url: 'http://127.0.0.1:9/health',
      method: 'GET',
      intervalSec: 30,
      timeoutMs: 1000,
      expectedStatus: 200,
      isPublic: false,
      ...overrides,
    });
  expect(response.status).toBe(201);
  return response.body.data;
}

describe('HTTP API', () => {
  beforeAll(startMemoryDb, 600000);
  afterAll(stopMemoryDb, 600000);
  beforeEach(clearCollections);

  test('registers, logs in, and returns the current user', async () => {
    const created = await register('Asha@Example.com');

    const me = await request(app).get('/api/auth/me').set(auth(created.token));
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe('asha@example.com');

    const login = await request(app).post('/api/auth/login').send({
      email: 'asha@example.com',
      password: 'password123',
    });
    expect(login.status).toBe(200);
    expect(login.body.data.token).toEqual(expect.any(String));
    expect(login.body.data.refreshToken).toEqual(expect.any(String));

    const renewed = await request(app).post('/api/auth/refresh').send({
      refreshToken: login.body.data.refreshToken,
    });
    expect(renewed.status).toBe(200);
    expect(renewed.body.data.token).toEqual(expect.any(String));
    const stillMe = await request(app).get('/api/auth/me').set(auth(renewed.body.data.token));
    expect(stillMe.status).toBe(200);

    const rejected = await request(app).post('/api/auth/login').send({
      email: 'asha@example.com',
      password: 'wrong-password',
    });
    expect(rejected.status).toBe(401);
    expect(rejected.body.error.code).toBe('INVALID_CREDENTIALS');

    const duplicate = await request(app).post('/api/auth/register').send({
      name: 'Asha',
      email: 'asha@example.com',
      password: 'password123',
    });
    expect(duplicate.status).toBe(409);
  });

  test('returns 400 for invalid input and 401 without a token', async () => {
    const invalid = await request(app).post('/api/auth/register').send({
      name: '',
      email: 'not-an-email',
      password: 'short',
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(app).get('/api/services');
    expect(missing.status).toBe(401);

    const user = await register('owner@example.com');
    const badInterval = await request(app).post('/api/services').set(auth(user.token)).send({
      name: 'Too fast',
      url: 'http://127.0.0.1:9/',
      intervalSec: 10,
    });
    expect(badInterval.status).toBe(400);

    const unsafe = await request(app).post('/api/services').set(auth(user.token)).send({
      name: 'Local file',
      url: 'file:///etc/passwd',
    });
    expect(unsafe.status).toBe(400);
    expect(unsafe.body.error.code).toBe('UNSAFE_URL');
  });

  test('keeps services private to their owner', async () => {
    const owner = await register('owner@example.com', 'Owner');
    const other = await register('other@example.com', 'Other');
    const service = await createMonitor(owner.token);

    const hidden = await request(app).get(`/api/services/${service.id}`).set(auth(other.token));
    expect(hidden.status).toBe(404);

    const updated = await request(app).put(`/api/services/${service.id}`).set(auth(owner.token)).send({
      name: 'Example renamed',
      url: 'http://127.0.0.1:9/health',
      method: 'HEAD',
      intervalSec: 60,
      timeoutMs: 2000,
      expectedStatus: 204,
      isPublic: true,
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Example renamed');
    expect(updated.body.data.slug).toBe(service.slug);

    const list = await request(app).get('/api/services').set(auth(owner.token));
    expect(list.body.data).toHaveLength(1);
    expect(await request(app).get('/api/services').set(auth(other.token))).toMatchObject({
      status: 200,
      body: { data: [] },
    });
  });

  test('lists incidents, hides private status pages, and removes data with the service', async () => {
    const owner = await register('owner@example.com', 'Owner');
    const other = await register('other@example.com', 'Other');
    const service = await createMonitor(owner.token, { name: 'Public API', isPublic: false });

    const hidden = await request(app).get(`/api/status/${service.slug}`);
    expect(hidden.status).toBe(404);

    const doc = await Service.findById(service.id);
    const failure = { success: false, statusCode: 500, responseMs: 25, error: 'HTTP 500' };
    await processCheckResult(doc, failure);
    await processCheckResult(await Service.findById(service.id), failure);
    await processCheckResult(await Service.findById(service.id), failure);

    const incidents = await request(app).get('/api/incidents?status=open').set(auth(owner.token));
    expect(incidents.status).toBe(200);
    expect(incidents.body.data).toHaveLength(1);
    const incidentId = incidents.body.data[0].id;

    const forbidden = await request(app).get(`/api/incidents/${incidentId}`).set(auth(other.token));
    expect(forbidden.status).toBe(404);

    const noted = await request(app)
      .post(`/api/incidents/${incidentId}/notes`)
      .set(auth(owner.token))
      .send({ text: 'Paged the on-call rotation.' });
    expect(noted.status).toBe(201);
    expect(noted.body.data.notes[0]).toMatchObject({
      text: 'Paged the on-call rotation.',
      authorName: 'Owner',
    });

    const paused = await request(app).patch(`/api/services/${service.id}/pause`).set(auth(owner.token));
    expect(paused.body.data.isPaused).toBe(true);
    expect(await Incident.countDocuments({ service: service.id, status: 'open' })).toBe(1);

    const published = await request(app).put(`/api/services/${service.id}`).set(auth(owner.token)).send({
      name: 'Public API',
      url: 'http://127.0.0.1:9/health',
      method: 'GET',
      intervalSec: 30,
      timeoutMs: 1000,
      expectedStatus: 200,
      isPublic: true,
    });
    expect(published.status).toBe(200);

    const statusPage = await request(app).get(`/api/status/${service.slug}`);
    expect(statusPage.status).toBe(200);
    expect(statusPage.body.data.name).toBe('Public API');
    expect(statusPage.body.data.incidents).toHaveLength(1);
    expect(statusPage.body.data.url).toBeUndefined();
    expect(JSON.stringify(statusPage.body.data)).not.toContain('127.0.0.1');

    const stats = await request(app)
      .get(`/api/services/${service.id}/stats?range=24h`)
      .set(auth(owner.token));
    expect(stats.body.data).toMatchObject({ totalChecks: 3, uptimePct: 0 });

    const checks = await request(app)
      .get(`/api/services/${service.id}/checks?range=1h`)
      .set(auth(owner.token));
    expect(checks.body.data).toHaveLength(3);

    const summary = await request(app).get('/api/metrics/summary').set(auth(owner.token));
    expect(summary.body.data.totalServices).toBe(1);
    expect(summary.body.data.downCount).toBe(1);
    expect(summary.body.data.openIncidents).toBe(1);

    const removed = await request(app).delete(`/api/services/${service.id}`).set(auth(owner.token));
    expect(removed.body.data.deleted).toBe(true);
    expect(await Incident.countDocuments({ service: service.id })).toBe(0);
    expect((await request(app).get(`/api/services/${service.id}`).set(auth(owner.token))).status).toBe(404);
    expect((await request(app).get(`/api/status/${service.slug}`)).status).toBe(404);
  });

  test('reports database health', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', db: 'connected' });
    expect(response.body.uptime).toEqual(expect.any(Number));
  });
});
