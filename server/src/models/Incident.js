const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, maxlength: 1000 },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true, maxlength: 80 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const incidentSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['open', 'resolved'], required: true },
    startedAt: { type: Date, required: true },
    resolvedAt: { type: Date, default: null },
    durationMs: { type: Number, default: null },
    reason: { type: String, default: '', maxlength: 500 },
    notes: { type: [noteSchema], default: [] },
  },
  { timestamps: true },
);

incidentSchema.index({ service: 1, status: 1 });
// One open incident per service. Concurrent checks can both decide to open one;
// the loser gets a duplicate-key error and the caller keeps the winner.
incidentSchema.index(
  { service: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'open' },
    name: 'one_open_incident_per_service',
  },
);

module.exports = mongoose.model('Incident', incidentSchema);
