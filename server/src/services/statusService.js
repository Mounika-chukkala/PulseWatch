const Service = require('../models/Service');
const Incident = require('../models/Incident');
const ApiError = require('../utils/ApiError');
const { calcUptimePct, rangeStart } = require('./metricsService');
const CheckResult = require('../models/CheckResult');

async function getPublicStatus(slug) {
  const service = await Service.findOne({ slug, isPublic: true });
  if (!service) {
    throw new ApiError(404, 'NOT_FOUND', 'Status page not found');
  }

  const since = rangeStart('90d');
  const [total, successful, incidents] = await Promise.all([
    CheckResult.countDocuments({ service: service._id, checkedAt: { $gte: since } }),
    CheckResult.countDocuments({
      service: service._id,
      checkedAt: { $gte: since },
      success: true,
    }),
    Incident.find({ service: service._id }).sort({ startedAt: -1 }).limit(10),
  ]);

  return {
    name: service.name,
    slug: service.slug,
    status: service.status,
    isPaused: service.isPaused,
    uptimePct90d: calcUptimePct(successful, total),
    incidents: incidents.map((incident) => ({
      status: incident.status,
      startedAt: incident.startedAt,
      resolvedAt: incident.resolvedAt,
      durationMs: incident.durationMs,
    })),
  };
}

module.exports = { getPublicStatus };
