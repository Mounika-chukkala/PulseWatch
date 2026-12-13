const cron = require('node-cron');
const { env } = require('../config/env');
const Service = require('../models/Service');
const { checkService } = require('../services/checkerService');
const { processCheckResult } = require('../services/incidentService');
const { mapWithConcurrency } = require('../utils/pool');
const logger = require('../utils/logger');

let task = null;
let running = false;

function isDue(service, now = Date.now()) {
  if (service.isPaused) return false;
  if (!service.lastCheckedAt) return true;
  return now - new Date(service.lastCheckedAt).getTime() >= service.intervalSec * 1000;
}

async function runDueChecks(now = Date.now()) {
  if (running) {
    logger.warn('Skipping check tick because the previous run is still active');
    return { skipped: true, checked: 0 };
  }

  running = true;
  try {
    const services = await Service.find({ isPaused: false });
    const due = services.filter((service) => isDue(service, now));

    await mapWithConcurrency(due, env.CHECK_CONCURRENCY, async (service) => {
      try {
        const result = await checkService(service);
        await processCheckResult(service, result);
      } catch (error) {
        logger.error({ err: error, serviceId: String(service._id) }, 'Service check failed');
      }
    });

    if (due.length > 0) {
      logger.debug({ checked: due.length }, 'Check tick finished');
    }

    return { skipped: false, checked: due.length };
  } finally {
    running = false;
  }
}

function startScheduler() {
  if (task) return task;

  const seconds = Math.min(59, Math.max(1, Math.round(env.SCHEDULER_TICK_MS / 1000)));
  task = cron.schedule(`*/${seconds} * * * * *`, () => {
    void runDueChecks();
  });
  task.unref?.();
  logger.info({ everySeconds: seconds }, 'Uptime scheduler started');
  return task;
}

function stopScheduler() {
  if (!task) return;
  const current = task;
  task = null;
  Promise.resolve(current.stop()).catch((error) => {
    logger.error({ err: error }, 'Failed to stop scheduler');
  });
}

module.exports = {
  isDue,
  runDueChecks,
  startScheduler,
  stopScheduler,
};
