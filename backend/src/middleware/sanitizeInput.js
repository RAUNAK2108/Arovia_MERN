// NoSQL (MongoDB) operator-injection defense.
//
// Express's query-string parser (`qs`) turns `?status[$ne]=null` into
// `req.query.status === { $ne: 'null' }`. Several list endpoints assign a
// raw query-string value straight into a Mongoose filter object, e.g.
// `if (status) query.status = status;` followed by `Model.find(query)`.
// If `status` is itself an object like `{ $ne: 'null' }`, MongoDB reads it
// as a query operator rather than a literal value to match — the classic
// operator-injection class ($ne/$gt/$regex/$where/...). The same applies
// to req.body for any route not yet covered by a `.strict()` Zod schema
// (the Zod rollout is in progress; this middleware is the backstop for
// everything it doesn't cover yet, and stays as defense-in-depth after).
//
// Fix: strip any object key that starts with "$" or contains "." (the two
// characters MongoDB treats specially — the latter for dotted-path
// injection into embedded documents) from req.body, req.query and
// req.params, recursively, before any route handler sees them. Mutates
// the existing objects in place rather than reassigning req.query/req.body
// themselves, since those properties are not safely reassignable on every
// Express/Node version.
const DANGEROUS_KEY = /^\$|\./;

function sanitizeValue(value) {
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (DANGEROUS_KEY.test(key)) continue; // drop the operator-shaped key entirely
      clean[key] = sanitizeValue(val);
    }
    return clean;
  }
  return value;
}

function sanitizeInPlace(target) {
  if (!target || typeof target !== 'object') return;
  for (const key of Object.keys(target)) {
    if (DANGEROUS_KEY.test(key)) {
      delete target[key];
      continue;
    }
    target[key] = sanitizeValue(target[key]);
  }
}

export function sanitizeMongoOperators(req, _res, next) {
  sanitizeInPlace(req.body);
  sanitizeInPlace(req.query);
  sanitizeInPlace(req.params);
  next();
}
