const mongoose = require('mongoose');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');
const Service = require('../models/Service');
const ApiError = require('../utils/ApiError');

const RANGE_MS = {
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
  '90d': 90 * 24 * 60 * 60 * 1000,
};

function rangeStart(range, now = Date.now()) {
  const windowMs = RANGE_MS[range];
  if (!windowMs) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid range');
  }
  return new Date(now - windowMs);
}

function calcUptimePct(successful, total) {
  if (!total) return null;
  return Math.round((successful / total) * 1000) / 10;
}

function calcAverage(total, count) {
  if (!count) return null;
  return Math.round(total / count);
}

function calcMttr(durations) {
  if (!durations.length) return null;
  const total = durations.reduce((sum, value) => sum + value, 0);
  return calcAverage(total, durations.length);
}

async function summarizeChecks(match) {
  const [row] = await CheckResult.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        successful: { $sum: { $cond: ['$success', 1, 0] } },
        responseTotal: { $sum: { $ifNull: ['$responseMs', 0] } },
        responseCount: {
          $sum: { $cond: [{ $isNumber: '$responseMs' }, 1, 0] },
        },
      },
    },
  ]);

  return {
    uptimePct: calcUptimePct(row?.successful || 0, row?.total || 0),
    avgResponseMs: calcAverage(row?.responseTotal || 0, row?.responseCount || 0),
    totalChecks: row?.total || 0,
  };
}

async function getServiceStats(service, range) {
  return summarizeChecks({
    service: service._id,
    checkedAt: { $gte: rangeStart(range) },
  });
}

async function listChecks(service, range) {
  const checks = await CheckResult.find({
    service: service._id,
    checkedAt: { $gte: rangeStart(range) },
  })
    .sort({ checkedAt: 1 })
    .limit(500);

  return checks.map((check) => ({
    id: check._id.toString(),
    serviceId: check.service.toString(),
    checkedAt: check.checkedAt,
    success: check.success,
    statusCode: check.statusCode,
    responseMs: check.responseMs,
    error: check.error,
  }));
}

async function getSummary(userId) {
  const services = await Service.find({ owner: userId });
  const ids = services.map((service) => service._id);
  const ownerId = new mongoose.Types.ObjectId(userId);
  const since = rangeStart('24h');

  const [checks, openIncidents, mttrRows] = await Promise.all([
    summarizeChecks({ service: { $in: ids }, checkedAt: { $gte: since } }),
    Incident.countDocuments({ owner: ownerId, status: 'open' }),
    Incident.aggregate([
      {
        $match: {
          owner: ownerId,
          status: 'resolved',
          durationMs: { $type: 'number' },
        },
      },
      { $group: { _id: null, total: { $sum: '$durationMs' }, count: { $sum: 1 } } },
    ]),
  ]);

  return {
    totalServices: services.length,
    upCount: services.filter((service) => service.status === 'up').length,
    downCount: services.filter((service) => service.status === 'down').length,
    openIncidents,
    uptimePct24h: checks.uptimePct,
    mttrMs: calcAverage(mttrRows[0]?.total || 0, mttrRows[0]?.count || 0),
  };
}

module.exports = {
  rangeStart,
  calcUptimePct,
  calcAverage,
  calcMttr,
  getServiceStats,
  listChecks,
  getSummary,
};
