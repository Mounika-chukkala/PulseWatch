const asyncHandler = require('../utils/asyncHandler');
const serviceService = require('../services/serviceService');
const metricsService = require('../services/metricsService');

const list = asyncHandler(async (req, res) => {
  const services = await serviceService.listServices(req.user.id);
  res.status(200).json({ data: services });
});

const create = asyncHandler(async (req, res) => {
  const service = await serviceService.createService(req.user.id, req.body);
  res.status(201).json({ data: service });
});

const get = asyncHandler(async (req, res) => {
  const service = await serviceService.getService(req.user.id, req.params.id);
  res.status(200).json({ data: service });
});

const update = asyncHandler(async (req, res) => {
  const service = await serviceService.updateService(req.user.id, req.params.id, req.body);
  res.status(200).json({ data: service });
});

const pause = asyncHandler(async (req, res) => {
  const service = await serviceService.togglePause(req.user.id, req.params.id);
  res.status(200).json({ data: service });
});

const remove = asyncHandler(async (req, res) => {
  const result = await serviceService.deleteService(req.user.id, req.params.id);
  res.status(200).json({ data: result });
});

const checks = asyncHandler(async (req, res) => {
  const service = await serviceService.getOwnedService(req.user.id, req.params.id);
  const data = await metricsService.listChecks(service, req.query.range);
  res.status(200).json({ data });
});

const stats = asyncHandler(async (req, res) => {
  const service = await serviceService.getOwnedService(req.user.id, req.params.id);
  const data = await metricsService.getServiceStats(service, req.query.range);
  res.status(200).json({ data });
});

module.exports = { list, create, get, update, pause, remove, checks, stats };
