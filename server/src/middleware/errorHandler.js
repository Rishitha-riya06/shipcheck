/**
 * 404 handler for any route that does not match an existing endpoint.
 */
function notFoundHandler(req, res, next) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Centralized Express error-handling middleware (must have 4 arguments).
 */
function errorHandler(err, req, res, next) {
  // 1. Zod validation error -> 400 with field-level messages
  if (err && err.name === 'ZodError' && Array.isArray(err.issues)) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    return res.status(400).json({
      error: 'Validation failed',
      details,
    });
  }

  // 2. Invalid MongoDB ObjectId (CastError) -> 400
  if (err && err.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid ID format for field "${err.path}"`,
    });
  }

  // 3. Duplicate key (e.g. unique Project name, Mongo error code 11000) -> 409
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      error: `A record with that ${field} already exists`,
    });
  }

  // 4. Explicit HTTP status errors (e.g. 404 from routes)
  if (err && typeof err.statusCode === 'number') {
    return res.status(err.statusCode).json({
      error: err.message || 'Request failed',
    });
  }

  // 5. Fallback for anything unexpected -> 500 without leaking stack traces
  console.error('Unhandled error:', err.message);
  return res.status(500).json({
    error: 'Internal server error',
  });
}

module.exports = { notFoundHandler, errorHandler };