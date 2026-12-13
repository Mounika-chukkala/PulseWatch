const healthService = require('../services/healthService');

function getHealth(req, res) {
  const health = healthService.getHealth();
  const statusCode = health.db === 'connected' ? 200 : 503;

  return res.status(statusCode).json(health);
}

module.exports = { getHealth };
