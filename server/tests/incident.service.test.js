const mongoose = require('mongoose');
const Service = require('../src/models/Service');
const Incident = require('../src/models/Incident');
const Notification = require('../src/models/Notification');
const CheckResult = require('../src/models/CheckResult');
const { processCheckResult } = require('../src/services/incidentService');
const { clearCollections, startMemoryDb, stopMemoryDb } = require('./memoryDb');

const failure = { success: false, statusCode: 500, responseMs: 40, error: 'HTTP 500' };
const success = { success: true, statusCode: 200, responseMs: 15, error: null };

async function makeService() {
  return Service.create({
    owner: new mongoose.Types.ObjectId(),
    name: 'Billing API',
    url: 'https://example.com/health',
    slug: `billing-${new mongoose.Types.ObjectId().toString().slice(-6)}`,
    intervalSec: 30,
    timeoutMs: 5000,
    expectedStatus: 200,
  });
}

async function apply(serviceId, check) {
  const service = await Service.findById(serviceId);
  await processCheckResult(service, check);
  return Service.findById(serviceId);
}

describe('incident processing', () => {
  beforeAll(startMemoryDb, 600000);
  afterAll(stopMemoryDb, 600000);
  beforeEach(clearCollections);

  test('does not open an incident while results are flapping', async () => {
    const service = await makeService();
    const pattern = [false, true, false, true, false, true];

    for (const ok of pattern) {
      await apply(service._id, ok ? success : failure);
    }

    expect(await Incident.countDocuments({ service: service._id })).toBe(0);
    expect((await Service.findById(service._id)).status).toBe('up');
  });

  test('opens one incident after three failures and ignores further failures', async () => {
    const service = await makeService();

    await apply(service._id, failure);
    await apply(service._id, failure);
    expect(await Incident.countDocuments()).toBe(0);
    expect((await Service.findById(service._id)).status).toBe('unknown');

    await apply(service._id, failure);
    expect(await Incident.countDocuments({ status: 'open' })).toBe(1);
    expect((await Service.findById(service._id)).status).toBe('down');
    expect(await Notification.countDocuments({ kind: 'down' })).toBe(1);

    await apply(service._id, failure);
    expect(await Incident.countDocuments({ service: service._id })).toBe(1);
    expect(await CheckResult.countDocuments({ service: service._id })).toBe(4);
  });

  test('resolves an open incident after two successes', async () => {
    const service = await makeService();
    await apply(service._id, failure);
    await apply(service._id, failure);
    await apply(service._id, failure);

    let current = await apply(service._id, success);
    expect(current.status).toBe('down');
    expect(await Incident.countDocuments({ status: 'open' })).toBe(1);

    current = await apply(service._id, success);
    const incident = await Incident.findOne({ service: service._id });
    expect(current.status).toBe('up');
    expect(incident.status).toBe('resolved');
    expect(incident.resolvedAt).toBeInstanceOf(Date);
    expect(incident.durationMs).toEqual(expect.any(Number));
    expect(incident.durationMs).toBeGreaterThanOrEqual(0);
    expect(await Notification.countDocuments({ kind: 'recovered' })).toBe(1);
  });

  test('keeps a single open incident when two checks cross the threshold together', async () => {
    const service = await makeService();
    await Service.updateOne({ _id: service._id }, { consecutiveFailures: 2 });
    const [first, second] = await Promise.all([
      Service.findById(service._id),
      Service.findById(service._id),
    ]);

    await Promise.all([processCheckResult(first, failure), processCheckResult(second, failure)]);

    expect(await Incident.countDocuments({ service: service._id, status: 'open' })).toBe(1);
    expect((await Service.findById(service._id)).status).toBe('down');
  });

  test('sets status to up on success when no incident was opened', async () => {
    const service = await makeService();
    const current = await apply(service._id, success);

    expect(current.status).toBe('up');
    expect(await Incident.countDocuments()).toBe(0);
  });
});
