const axios = require('axios');
const { env } = require('../config/env');
const { inspectUrl } = require('../utils/urlGuard');

function failed(started, error, statusCode = null) {
  return {
    success: false,
    statusCode,
    responseMs: Date.now() - started,
    error: String(error || 'Request failed').slice(0, 500),
  };
}

async function checkService(service, options = {}) {
  const started = Date.now();
  const allowPrivateTargets = options.allowPrivateTargets ?? env.ALLOW_PRIVATE_TARGETS;

  try {
    const inspection = await inspectUrl(service.url, { allowPrivateTargets });
    if (!inspection.ok) {
      return failed(started, inspection.reason);
    }

    // Connect only to an address we already classified. Redirects stay off so a
    // 3xx cannot smuggle the request onto a private host.
    const target = inspection.addresses[0];
    const response = await axios.request({
      url: inspection.href,
      method: service.method || 'GET',
      timeout: service.timeoutMs || 5000,
      maxRedirects: 0,
      validateStatus: () => true,
      responseType: 'stream',
      lookup: (...args) => {
        const callback = args[args.length - 1];
        callback(null, target.address, target.family);
      },
      headers: {
        Accept: '*/*',
        'User-Agent': 'PulseWatch/1.0',
      },
    });

    response.data?.destroy?.();

    const success = response.status === service.expectedStatus;
    return {
      success,
      statusCode: response.status,
      responseMs: Date.now() - started,
      error: success
        ? null
        : `Expected status ${service.expectedStatus} but received ${response.status}`,
    };
  } catch (error) {
    return failed(started, error.message || 'Request failed');
  }
}

module.exports = { checkService };
