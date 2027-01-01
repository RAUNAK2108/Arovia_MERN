import mongoose from 'mongoose';

function isPlainRecord(v) {
  return v !== null && typeof v === 'object' && !(v instanceof Date) && !Array.isArray(v)
    && !(v instanceof mongoose.Types.ObjectId);
}

// Resolves Mongoose Documents to their own toJSON() output (which already
// strips sensitive fields per-model, e.g. hashedPassword) before any key
// renaming happens, so per-model security stripping always runs first.
function materialize(value) {
  if (Array.isArray(value)) return value.map(materialize);
  if (value instanceof mongoose.Document) return materialize(value.toJSON());
  if (
    value && typeof value === 'object' && typeof value.toJSON === 'function'
    && !(value instanceof Date) && !(value instanceof mongoose.Types.ObjectId)
  ) {
    return materialize(value.toJSON());
  }
  if (isPlainRecord(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = materialize(v);
    return out;
  }
  return value;
}

const toSnakeKey = key => key.replace(/[A-Z]/g, m => `_${m.toLowerCase()}`);
const toCamelKey = key => key.replace(/_([a-zA-Z0-9])/g, (_, c) => c.toUpperCase());

function deepMapKeys(value, mapFn) {
  if (Array.isArray(value)) return value.map(v => deepMapKeys(v, mapFn));
  if (isPlainRecord(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[mapFn(k)] = deepMapKeys(v, mapFn);
    return out;
  }
  return value;
}

// Response side: Mongoose docs -> plain objects -> snake_case keys, so
// `full_name`, `scheduled_at`, `facility_id` etc. reach the client exactly
// as the original Python/Pydantic API produced them.
export function toSnakeCase(value) {
  return deepMapKeys(materialize(value), toSnakeKey);
}

// Request side: incoming snake_case body/query -> camelCase, so existing
// service code (written in idiomatic camelCase) doesn't need to change.
export function toCamelCase(value) {
  return deepMapKeys(value, toCamelKey);
}
