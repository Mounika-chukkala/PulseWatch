const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');

function idOf(value) {
  if (!value) return null;
  if (value._id) return value._id.toString();
  return value.toString();
}

function toNotification(notification) {
  const service = notification.service;
  const incident = notification.incident;
  return {
    id: notification._id.toString(),
    kind: notification.kind,
    title: notification.title,
    body: notification.body,
    serviceName: service && service.name ? service.name : undefined,
    reason: incident && incident.reason ? incident.reason : notification.body,
    since: (incident && incident.startedAt) || notification.createdAt,
    readAt: notification.readAt,
    createdAt: notification.createdAt,
    serviceId: idOf(service),
    incidentId: idOf(incident),
  };
}

async function recordAlert({ owner, service, incident, kind, serviceName, reason }) {
  const name = serviceName || 'A website';
  const title = kind === 'down' ? `${name} is not working` : `${name} is working again`;
  const body =
    kind === 'down'
      ? `It failed several visits in a row. ${reason || 'PulseWatch could not get the reply you asked for.'}`
      : 'It answered correctly twice in a row, so the problem is closed.';

  const notification = await Notification.create({
    owner,
    service,
    incident,
    kind,
    title,
    body: body.slice(0, 500),
  });
  return toNotification(notification);
}

async function listNotifications(userId) {
  const notifications = await Notification.find({ owner: userId })
    .sort({ createdAt: -1 })
    .limit(30)
    .populate('service', 'name')
    .populate('incident', 'startedAt reason status');
  const unreadCount = await Notification.countDocuments({ owner: userId, readAt: null });
  return {
    items: notifications.map(toNotification),
    unreadCount,
  };
}

async function markRead(userId, notificationId) {
  if (!mongoose.isValidObjectId(notificationId)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid notification id');
  }

  const notification = await Notification.findOne({ _id: notificationId, owner: userId });
  if (!notification) {
    throw new ApiError(404, 'NOT_FOUND', 'Alert not found');
  }

  if (!notification.readAt) {
    notification.readAt = new Date();
    await notification.save();
  }
  return toNotification(notification);
}

async function markAllRead(userId) {
  const result = await Notification.updateMany(
    { owner: userId, readAt: null },
    { $set: { readAt: new Date() } },
  );
  return { updated: result.modifiedCount };
}

module.exports = { recordAlert, listNotifications, markRead, markAllRead };
