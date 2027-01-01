import { toCamelCase, toSnakeCase } from '../utils/caseConvert.js';

// Converts incoming snake_case request bodies/query strings to camelCase
// before any route handler sees them. Applied globally, once, so every
// route written in camelCase (the whole app) automatically accepts the
// existing frontend's snake_case payloads without per-route changes.
export function normalizeRequestCase(req, _res, next) {
  if (req.body && typeof req.body === 'object' && Object.keys(req.body).length) {
    req.body = toCamelCase(req.body);
  }
  if (req.query && typeof req.query === 'object' && Object.keys(req.query).length) {
    req.query = toCamelCase(req.query);
  }
  next();
}

// Wraps res.json so every response (Mongoose documents, plain objects,
// arrays, nested pagination envelopes) is converted to snake_case before
// it reaches the client — the exact contract the existing frontend was
// built against.
export function snakeCaseResponses(_req, res, next) {
  const originalJson = res.json.bind(res);
  res.json = data => originalJson(toSnakeCase(data));
  next();
}
