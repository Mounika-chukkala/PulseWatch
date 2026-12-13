const asyncHandler = require('../utils/asyncHandler');
const notificationService = require('../services/notificationService');

const list = asyncHandler(async (req, res) => {
  const data = await notificationService.listNotifications(req.user.id);
  res.status(200).json({ data });
});

const markRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markRead(req.user.id, req.params.id);
  res.status(200).json({ data });
});

const markAllRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllRead(req.user.id);
  res.status(200).json({ data });
});

module.exports = { list, markRead, markAllRead };
