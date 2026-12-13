const mongoose = require('mongoose');
const { env } = require('../config/env');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { getOwnedService } = require('./serviceService');
const { recordAlert } = require('./notificationService');

function isDuplicateKey(error) {
  return error && (error.code === 11000 || error.code === 11001);
}

function checkReason(check) {
  if (check.error) return String(check.error).slice(0, 500);
  if (check.statusCode) return `Unexpected status ${check.statusCode}`;
  return 'Check failed';
}

async function openIncident(service, check) {
  const existing = await Incident.findOne({ service: service._id, status: 'open' });
  if (existing) return existing;

  try {
    const incident = await Incident.create({
      service: service._id,
      owner: service.owner,
      status: 'open',
      startedAt: new Date(),
      reason: checkReason(check),
    });
    logger.info({ serviceId: String(service._id), incidentId: String(incident._id) }, 'Incident opened');
    await recordAlert({
      owner: service.owner,
      service: service._id,
      incident: incident._id,
      kind: 'down',
      serviceName: service.name,
      reason: incident.reason,
    });
    return incident;
  } catch (error) {
    if (isDuplicateKey(error)) return null;
    throw error;
  }
}

async function resolveIncident(service) {
  const incident = await Incident.findOne({ service: service._id, status: 'open' });
  if (!incident) return null;

  const resolvedAt = new Date();
  incident.status = 'resolved';
  incident.resolvedAt = resolvedAt;
  incident.durationMs = Math.max(0, resolvedAt.getTime() - incident.startedAt.getTime());
  await incident.save();
  logger.info(
    { serviceId: String(service._id), incidentId: String(incident._id), durationMs: incident.durationMs },
    'Incident resolved',
  );
  await recordAlert({
    owner: service.owner,
    service: service._id,
    incident: incident._id,
    kind: 'recovered',
    serviceName: service.name,
  });
  return incident;
}

async function processCheckResult(service, check) {
  const checkedAt = new Date();

  await CheckResult.create({
    service: service._id,
    checkedAt,
    success: check.success,
    statusCode: check.statusCode,
    responseMs: check.responseMs,
    error: check.error ? String(check.error).slice(0, 500) : null,
  });

  service.lastCheckedAt = checkedAt;
  service.lastResponseMs = check.responseMs;

  if (!check.success) {
    service.consecutiveFailures += 1;
    service.consecutiveSuccesses = 0;

    if (service.consecutiveFailures >= env.FAILURE_THRESHOLD) {
      service.status = 'down';
      await openIncident(service, check);
    }
  } else {
    service.consecutiveSuccesses += 1;
    service.consecutiveFailures = 0;
    const open = await Incident.findOne({ service: service._id, status: 'open' });

    if (open && service.consecutiveSuccesses >= env.RECOVERY_THRESHOLD) {
      await resolveIncident(service);
      service.status = 'up';
    } else if (!open) {
      service.status = 'up';
    }
  }

  await service.save();
  return service;
}

function toIncident(incident) {
  const service = incident.service;
  let serviceRef = null;
  if (service && service.name) {
    serviceRef = {
      id: service._id.toString(),
      name: service.name,
      slug: service.slug,
      status: service.status,
    };
  } else if (service) {
    serviceRef = { id: service.toString() };
  }

  return {
    id: incident._id.toString(),
    service: serviceRef,
    status: incident.status,
    startedAt: incident.startedAt,
    resolvedAt: incident.resolvedAt,
    durationMs: incident.durationMs,
    reason: incident.reason,
    notes: (incident.notes || []).map((note) => ({
      text: note.text,
      author: note.author.toString(),
      authorName: note.authorName,
      createdAt: note.createdAt,
    })),
  };
}

async function listIncidents(userId, { status, serviceId } = {}) {
  const filter = { owner: userId };
  if (status) filter.status = status;
  if (serviceId) {
    await getOwnedService(userId, serviceId);
    filter.service = serviceId;
  }

  const incidents = await Incident.find(filter)
    .sort({ startedAt: -1 })
    .limit(100)
    .populate('service', 'name slug status');

  return incidents.map(toIncident);
}

async function getIncident(userId, incidentId) {
  if (!mongoose.isValidObjectId(incidentId)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid incident id');
  }

  const incident = await Incident.findOne({ _id: incidentId, owner: userId }).populate(
    'service',
    'name slug status',
  );
  if (!incident) {
    throw new ApiError(404, 'NOT_FOUND', 'Incident not found');
  }
  return toIncident(incident);
}

async function addNote(userId, incidentId, text, authorName) {
  if (!mongoose.isValidObjectId(incidentId)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid incident id');
  }

  const incident = await Incident.findOne({ _id: incidentId, owner: userId });
  if (!incident) {
    throw new ApiError(404, 'NOT_FOUND', 'Incident not found');
  }

  incident.notes.push({
    text,
    author: userId,
    authorName,
    createdAt: new Date(),
  });
  await incident.save();
  await incident.populate('service', 'name slug status');
  return toIncident(incident);
}

module.exports = { processCheckResult, listIncidents, getIncident, addNote };
