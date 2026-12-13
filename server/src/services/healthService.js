const { isDatabaseConnected } = require('../config/db');

function getHealth() {
  const db = isDatabaseConnected() ? 'connected' : 'disconnected';

  return {
    status: db === 'connected' ? 'ok' : 'degraded',
    uptime: process.uptime(),
    db,
  };
}

module.exports = { getHealth };
