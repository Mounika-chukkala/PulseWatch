const asyncHandler = require('../utils/asyncHandler');
const metricsService = require('../services/metricsService');

const summary = asyncHandler(async (req, res) => {
  const data = await metricsService.getSummary(req.user.id);
  res.status(200).json({ data });
});

module.exports = { summary };
