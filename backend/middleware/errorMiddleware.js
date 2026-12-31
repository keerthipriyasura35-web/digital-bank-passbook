const AppError = require('../utils/appError');
const { logError } = require('../utils/logger');

/**
 * Handle unmatched API routes with a clean JSON 404 response.
 */
function notFound(req, res, next) {
  next(new AppError(`API route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Centralized Express error handler.
 * - Converts Mongoose validation, duplicate key, and cast errors into friendly messages.
 * - Logs unexpected server errors to `backend/logs/error.log` (never exposing secrets).
 */
function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'An unexpected server error occurred.';
  let details = err.details || null;

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier provided for ${err.path}.`;
  }

  // Mongoose duplicate key error (e.g., email or accountNumber already exists)
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    statusCode = 409;
    if (field === 'email') {
      message = 'An account with this email address is already registered.';
    } else {
      message = `A record with this ${field} already exists.`;
    }
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    details = Object.values(err.errors).map((e) => e.message);
    message = details.join(' ');
  }

  // Malformed JSON request body
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload in request body.';
  }

  // Multer file upload errors
  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Uploaded file is too large. Maximum allowed size is 2 MB.';
    } else {
      message = err.message || 'File upload failed.';
    }
  }

  // Log server errors (and unexpected failures) without passwords/tokens
  if (statusCode >= 500 || !err.isOperational) {
    logError(message, {
      statusCode,
      method: req.method,
      path: req.originalUrl,
      userId: req.user ? String(req.user._id) : undefined,
      errorName: err.name,
      stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
    });
  }

  const responseBody = {
    success: false,
    message,
  };

  if (details) {
    responseBody.errors = details;
  }

  if (process.env.NODE_ENV !== 'production' && statusCode >= 500) {
    responseBody.debug = err.name;
  }

  res.status(statusCode).json(responseBody);
}

module.exports = {
  notFound,
  errorHandler,
};
