import 'dotenv/config';

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 8000),

  // Bare, unauthenticated default — correct for a developer running a
  // local mongod directly (no Docker). The docker-compose stack below
  // overrides this with an authenticated URI of its own; production must
  // supply its own authenticated URI (enforced below).
  MONGODB_URI: required('MONGODB_URI', 'mongodb://localhost:27017/arovia'),

  // Separate secrets for access vs refresh tokens, same reasoning as the
  // original FastAPI backend: a leaked access-token secret must not also
  // let an attacker forge refresh tokens.
  JWT_ACCESS_SECRET: required('JWT_ACCESS_SECRET', process.env.NODE_ENV === 'test' ? 'test-access-secret' : undefined),
  JWT_REFRESH_SECRET: required('JWT_REFRESH_SECRET', process.env.NODE_ENV === 'test' ? 'test-refresh-secret' : undefined),
  JWT_ACCESS_EXPIRES_MIN: Number(process.env.JWT_ACCESS_EXPIRES_MIN || 15),
  JWT_REFRESH_EXPIRES_DAYS: Number(process.env.JWT_REFRESH_EXPIRES_DAYS || 30),

  // Bare, unauthenticated default for local, non-Docker dev. The
  // docker-compose stack supplies its own authenticated URL; production
  // must supply its own (enforced below).
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  // Strict: only the literal string '1' enables this — anything else
  // (unset, 'true', 'yes', '0', typos) leaves rate limiting ON. This is
  // deliberate: an ambiguous/misspelled value should fail safe (limits
  // stay enabled), never silently disable protection.
  RATE_LIMIT_DISABLED: process.env.RATE_LIMIT_DISABLED === '1',
  // Stricter, per-authenticated-user limit for the chatbot/AI endpoints
  // (each call is an LLM round-trip, not a cheap DB read). Keyed per-user
  // rather than per-IP so a shared-NAT rural clinic network doesn't get
  // throttled as a single client.
  AI_RATE_LIMIT_PER_HOUR: Number(process.env.AI_RATE_LIMIT_PER_HOUR || 60),

  CORS_ORIGINS: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map(s => s.trim()),

  // The standalone Python AI/OCR microservice — the only Python left in
  // the architecture. Everything else (business logic) lives in this
  // Node service.
  AI_SERVICE_URL: process.env.AI_SERVICE_URL || 'http://localhost:8100',
  AI_SERVICE_TOKEN: process.env.AI_SERVICE_TOKEN || '',

  LOCAL_STORAGE_DIR: process.env.LOCAL_STORAGE_DIR || './storage_data',

  // Payment gateway — see src/payments/provider.js. Defaults to an
  // honest "unconfigured" provider; no real gateway credentials exist
  // for this deployment.
  PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER || 'unconfigured',

  // External communication channels — see src/communications/providers.js.
  // All default to "unconfigured"; no real credentials exist for this
  // deployment.
  SMS_PROVIDER: process.env.SMS_PROVIDER || 'unconfigured',
  VOICE_PROVIDER: process.env.VOICE_PROVIDER || 'unconfigured',
  WHATSAPP_PROVIDER: process.env.WHATSAPP_PROVIDER || 'unconfigured',
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID || '',
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN || '',
  TWILIO_FROM_NUMBER: process.env.TWILIO_FROM_NUMBER || '',
  TWILIO_VOICE_LANGUAGE: process.env.TWILIO_VOICE_LANGUAGE || 'en-IN',
};

// Fails the app at startup, in production only, if a secret is missing,
// a known placeholder/example value (including the exact placeholder text
// shipped in .env.example — so that file can never accidentally work as a
// real production config), too short to resist brute-forcing, or shared
// between the two JWT secrets. Dev/test keep their relaxed defaults above
// so local setup and the test suite are unaffected.
const INSECURE_SECRET_VALUES = new Set([
  '',
  'secret',
  'changeme',
  'change-me',
  'password',
  'test-access-secret',
  'test-refresh-secret',
  'replace-with-a-long-random-value',
  'replace-with-a-different-long-random-value',
  'replace-with-a-shared-internal-service-token',
  'change-this-shared-secret',
]);

function assertStrongSecret(name, value) {
  if (!value || INSECURE_SECRET_VALUES.has(value.toLowerCase()) || value.length < 16) {
    throw new Error(
      `Refusing to start in production: ${name} is missing, a placeholder value, or too short. ` +
      `Set a real, random value of at least 16 characters.`
    );
  }
}

// Known docker-compose dev-only default passwords (see docker-compose.yml)
// — these work fine for a local `docker compose up`, but must never reach
// a real deployment. Matched case-insensitively against the whole
// connection string so it doesn't matter which component (user/db/host)
// the placeholder shows up in.
const INSECURE_CONNECTION_STRING_MARKERS = [
  'arovia_dev_root',
  'change_this_root_password_in_prod',
  'change_this_app_password_in_prod',
  'change_this_redis_password_in_prod',
  'localhost',
  '127.0.0.1',
];

function assertAuthenticatedConnectionString(name, uri, { requireCredentials }) {
  const lower = uri.toLowerCase();
  for (const marker of INSECURE_CONNECTION_STRING_MARKERS) {
    if (lower.includes(marker)) {
      throw new Error(
        `Refusing to start in production: ${name} still contains the local/dev placeholder "${marker}". ` +
        `Set a real production connection string.`
      );
    }
  }
  if (requireCredentials) {
    // mongodb://user:pass@host... or redis://:pass@host... — either way,
    // an '@' separating credentials from the host must be present.
    const hasCredentials = /:\/\/[^/@]*:[^/@]+@/.test(uri);
    if (!hasCredentials) {
      throw new Error(
        `Refusing to start in production: ${name} has no credentials in the connection string. ` +
        `Production MongoDB/Redis must require authentication.`
      );
    }
  }
}

if (env.NODE_ENV === 'production') {
  assertStrongSecret('JWT_ACCESS_SECRET', env.JWT_ACCESS_SECRET);
  assertStrongSecret('JWT_REFRESH_SECRET', env.JWT_REFRESH_SECRET);
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    throw new Error('Refusing to start in production: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must not be the same value.');
  }
  assertStrongSecret('AI_SERVICE_TOKEN', env.AI_SERVICE_TOKEN);
  if (env.CORS_ORIGINS.includes('*')) {
    throw new Error('Refusing to start in production: CORS_ORIGINS must not be "*" for an authenticated API.');
  }
  if (env.RATE_LIMIT_DISABLED) {
    throw new Error('Refusing to start in production: RATE_LIMIT_DISABLED=1 is not allowed in production.');
  }
  assertAuthenticatedConnectionString('MONGODB_URI', env.MONGODB_URI, { requireCredentials: true });
  assertAuthenticatedConnectionString('REDIS_URL', env.REDIS_URL, { requireCredentials: true });
}
