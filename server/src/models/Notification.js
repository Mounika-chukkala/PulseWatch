const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', required: true },
    kind: { type: String, enum: ['down', 'recovered'], required: true },
    title: { type: String, required: true, maxlength: 160 },
    body: { type: String, required: true, maxlength: 500 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

notificationSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
