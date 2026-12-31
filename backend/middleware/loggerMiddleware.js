const { logInfo } = require('../utils/logger');

/**
 * Lightweight API request logger.
 * Records HTTP method, path, status code, and response time without logging
 * request bodies, Authorization headers, passwords, or tokens.
 */
function requestLogger(req, res, next) {
  const start = Date.now();

  res.on('finish', () => {
    // Only log API calls to keep logs concise and readable
    if (!req.originalUrl.startsWith('/api')) return;

    const durationMs = Date.now() - start;
    logInfo('API Request', {
      method: req.method,
      path: req.originalUrl.split('?')[0],
      statusCode: res.statusCode,
      durationMs,
      userId: req.user ? String(req.user._id) : undefined,
    });
  });

  next();
}

module.exports = { requestLogger };
