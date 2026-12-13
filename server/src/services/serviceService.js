const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { env } = require('../config/env');
const Service = require('../models/Service');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');
const ApiError = require('../utils/ApiError');
const { inspectUrl } = require('../utils/urlGuard');

function toService(service) {
  return {
    id: service._id.toString(),
    ownerId: service.owner.toString(),
    name: service.name,
    url: service.url,
    method: service.method,
    intervalSec: service.intervalSec,
    timeoutMs: service.timeoutMs,
    expectedStatus: service.expectedStatus,
    slug: service.slug,
    isPublic: service.isPublic,
    isPaused: service.isPaused,
    status: service.status,
    consecutiveFailures: service.consecutiveFailures,
    consecutiveSuccesses: service.consecutiveSuccesses,
    lastCheckedAt: service.lastCheckedAt,
    lastResponseMs: service.lastResponseMs,
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
  };
}

function slugBase(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'service';
}

async function uniqueSlug(name) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = `${slugBase(name)}-${crypto.randomBytes(3).toString('hex')}`;
    const exists = await Service.exists({ slug });
    if (!exists) return slug;
  }
  throw new ApiError(500, 'SLUG_EXHAUSTED', 'Could not allocate a status page address');
}

async function assertSafeTarget(url) {
  const inspection = await inspectUrl(url, { allowPrivateTargets: env.ALLOW_PRIVATE_TARGETS });
  if (!inspection.ok) {
    throw new ApiError(400, 'UNSAFE_URL', inspection.reason);
  }
  return inspection.href;
}

async function getOwnedService(userId, serviceId) {
  if (!mongoose.isValidObjectId(serviceId)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid service id');
  }

  const service = await Service.findOne({ _id: serviceId, owner: userId });
  if (!service) {
    throw new ApiError(404, 'NOT_FOUND', 'Service not found');
  }
  return service;
}

async function listServices(userId) {
  const services = await Service.find({ owner: userId }).sort({ createdAt: -1 });
  return services.map(toService);
}

async function createService(userId, input) {
  const count = await Service.countDocuments({ owner: userId });
  if (count >= env.MAX_SERVICES_PER_USER) {
    throw new ApiError(
      409,
      'LIMIT_REACHED',
      `You can monitor at most ${env.MAX_SERVICES_PER_USER} services`,
    );
  }

  const url = await assertSafeTarget(input.url);
  const service = await Service.create({
    owner: userId,
    name: input.name,
    url,
    method: input.method,
    intervalSec: input.intervalSec,
    timeoutMs: input.timeoutMs,
    expectedStatus: input.expectedStatus,
    isPublic: input.isPublic,
    slug: await uniqueSlug(input.name),
  });

  return toService(service);
}

async function getService(userId, serviceId) {
  return toService(await getOwnedService(userId, serviceId));
}

async function updateService(userId, serviceId, input) {
  const service = await getOwnedService(userId, serviceId);
  service.name = input.name;
  service.url = await assertSafeTarget(input.url);
  service.method = input.method;
  service.intervalSec = input.intervalSec;
  service.timeoutMs = input.timeoutMs;
  service.expectedStatus = input.expectedStatus;
  service.isPublic = input.isPublic;
  await service.save();
  return toService(service);
}

async function togglePause(userId, serviceId) {
  const service = await getOwnedService(userId, serviceId);
  service.isPaused = !service.isPaused;
  await service.save();
  return toService(service);
}

async function deleteService(userId, serviceId) {
  const service = await getOwnedService(userId, serviceId);
  await CheckResult.deleteMany({ service: service._id });
  await Incident.deleteMany({ service: service._id });
  await service.deleteOne();
  return { id: serviceId, deleted: true };
}

module.exports = {
  listServices,
  createService,
  getService,
  updateService,
  togglePause,
  deleteService,
  getOwnedService,
  toService,
};
