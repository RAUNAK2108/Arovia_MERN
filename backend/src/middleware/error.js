import { AppError } from '../utils/errors.js';

// Wraps an async route handler so a rejected promise reaches the error
// handler instead of crashing the process / hanging the request.
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ detail: err.message });
  }

  if (err?.name === 'ValidationError' || err?.name === 'ZodError') {
    return res.status(422).json({ detail: err.message });
  }

  if (err?.code === 11000) {
    // Mongo duplicate key error
    return res.status(409).json({ detail: 'A record with this value already exists.' });
  }

  // Never leak internals (stack traces, DB errors) to the client — this
  // is a healthcare app; error message leakage is an audited risk.
  // eslint-disable-next-line no-console
  console.error(err);
  return res.status(500).json({ detail: 'An unexpected error occurred.' });
}
