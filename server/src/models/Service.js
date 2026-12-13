const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    url: { type: String, required: true, maxlength: 2048 },
    method: { type: String, enum: ['GET', 'HEAD'], default: 'GET' },
    intervalSec: { type: Number, required: true, min: 30, max: 3600, default: 60 },
    timeoutMs: { type: Number, required: true, min: 1000, max: 30000, default: 5000 },
    expectedStatus: { type: Number, required: true, min: 100, max: 599, default: 200 },
    slug: { type: String, required: true, unique: true },
    isPublic: { type: Boolean, default: false },
    isPaused: { type: Boolean, default: false },
    status: { type: String, enum: ['up', 'down', 'unknown'], default: 'unknown' },
    consecutiveFailures: { type: Number, default: 0 },
    consecutiveSuccesses: { type: Number, default: 0 },
    lastCheckedAt: { type: Date, default: null },
    lastResponseMs: { type: Number, default: null },
  },
  { timestamps: true },
);

serviceSchema.index({ owner: 1 });

module.exports = mongoose.model('Service', serviceSchema);
