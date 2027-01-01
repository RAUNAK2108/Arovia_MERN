import { ValidationAppError } from '../utils/errors.js';

// Wraps a Zod schema as Express middleware. Runs AFTER normalizeRequestCase
// (see app.js ordering), so schemas are written against camelCase field
// names — the same convention every service/route in this codebase uses.
export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      throw new ValidationAppError(`${firstIssue.path.join('.')}: ${firstIssue.message}`);
    }
    req.body = result.data;
    next();
  };
}
