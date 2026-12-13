const mongoose = require('mongoose');

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

const checkResultSchema = new mongoose.Schema({
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
  checkedAt: { type: Date, required: true },
  success: { type: Boolean, required: true },
  statusCode: { type: Number, default: null },
  responseMs: { type: Number, required: true },
  error: { type: String, default: null, maxlength: 500 },
});

checkResultSchema.index({ service: 1, checkedAt: -1 });
checkResultSchema.index({ checkedAt: 1 }, { expireAfterSeconds: THIRTY_DAYS_SECONDS });

module.exports = mongoose.model('CheckResult', checkResultSchema);
