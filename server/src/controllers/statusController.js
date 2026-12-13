const asyncHandler = require('../utils/asyncHandler');
const statusService = require('../services/statusService');

const get = asyncHandler(async (req, res) => {
  const data = await statusService.getPublicStatus(req.params.slug);
  res.status(200).json({ data });
});

module.exports = { get };
