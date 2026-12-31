const fs = require('fs');
const path = require('path');

const logsDir = path.join(__dirname, '..', 'logs');
const errorLogFile = path.join(logsDir, 'error.log');
const accessLogFile = path.join(logsDir, 'access.log');

// Ensure logs directory exists
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Keys that must NEVER be written to log files
const SENSITIVE_KEYS = new Set([
  'password',
  'confirmPassword',
  'currentPassword',
  'newPassword',
  'token',
  'authorization',
  'jwt',
  'accountNumber',
  'secret',
]);

/**
 * Recursively redact sensitive properties from objects before logging.
 */
function sanitize(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitize);

  const clean = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key) || SENSITIVE_KEYS.has(key.toLowerCase())) {
      clean[key] = '[REDACTED]';
    } else if (value && typeof value === 'object') {
      clean[key] = sanitize(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

function appendLine(filePath, entry) {
  const line = `${JSON.stringify(entry)}\n`;
  fs.appendFile(filePath, line, (err) => {
    if (err) {
      // Fallback to stderr only if writing the log file itself fails
      console.error('Failed to write log file:', err.message);
    }
  });
}

function logError(message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level: 'ERROR',
    message,
    ...sanitize(meta),
  };
  appendLine(errorLogFile, entry);
  if (process.env.NODE_ENV !== 'production') {
    console.error(`[ERROR] ${entry.timestamp} - ${message}`);
  }
}

function logInfo(message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level: 'INFO',
    message,
    ...sanitize(meta),
  };
  appendLine(accessLogFile, entry);
}

module.exports = {
  logError,
  logInfo,
  sanitize,
  errorLogFile,
  accessLogFile,
};
