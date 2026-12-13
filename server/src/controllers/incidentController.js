const asyncHandler = require('../utils/asyncHandler');
const incidentService = require('../services/incidentService');

const list = asyncHandler(async (req, res) => {
  const incidents = await incidentService.listIncidents(req.user.id, {
    status: req.query.status,
    serviceId: req.query.service,
  });
  res.status(200).json({ data: incidents });
});

const get = asyncHandler(async (req, res) => {
  const incident = await incidentService.getIncident(req.user.id, req.params.id);
  res.status(200).json({ data: incident });
});

const addNote = asyncHandler(async (req, res) => {
  const incident = await incidentService.addNote(
    req.user.id,
    req.params.id,
    req.body.text,
    req.user.name,
  );
  res.status(201).json({ data: incident });
});

module.exports = { list, get, addNote };
