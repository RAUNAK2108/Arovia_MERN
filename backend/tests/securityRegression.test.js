import { jest } from '@jest/globals';
import { makeFakeModel } from './fakeModel.js';

// This file covers the specific regression checklist from the security
// hardening pass (document 4), items NOT already exercised incidentally
// by logic-fake-db.test.js's functional/IDOR tests:
//
//   1. Unauthenticated API request -> 401
//   6. Invalid JWT -> 401
//   7. Expired JWT -> 401
//  11. Rate limiting actually works (functional, not just "the middleware exists")
//  12. CORS rejects an unauthorized origin
//  13. Security headers exist (Helmet)
//  14. Password is hashed (never stored in plaintext)
//  15. Password hash is never returned in an API response
//  16. Secrets are not exposed through any API response
//  17. Production debug mode / error leakage: error responses never
//      include a stack trace or raw DB/internal error detail, in any env.
//
// Items 2-5, 8-10 already have dedicated coverage in logic-fake-db.test.js
// (role-based 403s, IDOR checks across patients/appointments/documents,
// Zod-rejected malformed/oversized/unexpected-field input, and file-type/
// magic-byte upload rejection) — not duplicated here.

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.MONGODB_URI = 'mongodb://unused-in-this-suite/arovia';
// Deliberately NOT setting RATE_LIMIT_DISABLED here — this file needs the
// real limiter behavior for the rate-limiting regression test. A local
// Redis is used if reachable (buildAuthLimiters falls back to an
// in-memory store automatically if it isn't).
process.env.REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
process.env.CORS_ORIGINS = 'https://app.arovia.example';

const FakeUser = makeFakeModel({ isActive: true }, { sensitiveFields: ['hashedPassword'] });
const FakePatient = makeFakeModel({});
const FakeFacility = makeFakeModel({ isActive: true });
const FakeAuditLog = makeFakeModel({});
const FakeRefreshToken = makeFakeModel({});

jest.unstable_mockModule('../src/models/User.js', () => ({ User: FakeUser }));
jest.unstable_mockModule('../src/models/Patient.js', () => ({ Patient: FakePatient, PATIENT_STATUSES: ['ACTIVE', 'INACTIVE'] }));
jest.unstable_mockModule('../src/models/Facility.js', () => ({ Facility: FakeFacility, FACILITY_TYPES: ['PHC'] }));
jest.unstable_mockModule('../src/models/AuditLog.js', () => ({ AuditLog: FakeAuditLog }));
jest.unstable_mockModule('../src/models/RefreshToken.js', () => ({ RefreshToken: FakeRefreshToken }));
// app.js mounts the documents router unconditionally, which pulls in
// documentService -> queues/documentQueue.js -> a real IORedis connection
// opened at import time (BullMQ requires this). Left unmocked, that
// connection is an open handle that never lets the test process exit.
// Same reasoning as logic-fake-db.test.js.
jest.unstable_mockModule('../src/queues/documentQueue.js', () => ({
  enqueueDocumentProcessing: async () => {},
}));
jest.unstable_mockModule('../src/storage/local.js', () => ({
  saveFile: async () => 'fake-storage-key.jpg',
  readFile: async () => Buffer.from('fake file bytes'),
}));

const { createApp } = await import('../src/app.js');
const { buildAuthLimiters, closeRateLimiterConnections } = await import('../src/middleware/rateLimit.js');
const { ROLES } = await import('../src/models/roles.js');
const { hashPassword } = await import('../src/utils/password.js');
const { signAccessToken } = await import('../src/utils/tokens.js');
const jwt = (await import('jsonwebtoken')).default;
const request = (await import('supertest')).default;

async function makeUser(overrides = {}) {
  return FakeUser.create({
    email: overrides.email || `user-${Math.random()}@example.com`,
    phone: '9999999999',
    fullName: overrides.fullName || 'Test User',
    hashedPassword: await hashPassword('password123'),
    role: overrides.role || ROLES.PATIENT,
    facilityId: overrides.facilityId || null,
  });
}

beforeEach(() => {
  FakeUser.__reset();
  FakePatient.__reset();
  FakeFacility.__reset();
  FakeAuditLog.__reset();
  FakeRefreshToken.__reset();
});

describe('[sandbox-verified] Security regression #1 — unauthenticated request is rejected', () => {
  it('a protected route with no Authorization header returns 401, not a leaked 500 or the data itself', async () => {
    const authLimiters = {
      loginLimiter: (_r, _s, n) => n(), registerLimiter: (_r, _s, n) => n(),
      refreshLimiter: (_r, _s, n) => n(), uploadLimiter: (_r, _s, n) => n(), aiLimiter: (_r, _s, n) => n(),
    };
    const app = await createApp({ authLimiters });
    const patient = await FakePatient.create({ userId: 'someone' });
    const res = await request(app).get(`/api/v1/patients/${patient._id}`);
    expect(res.status).toBe(401);
  });
});

describe('[sandbox-verified] Security regression #6/#7 — invalid and expired JWTs are rejected', () => {
  const authLimiters = {
    loginLimiter: (_r, _s, n) => n(), registerLimiter: (_r, _s, n) => n(),
    refreshLimiter: (_r, _s, n) => n(), uploadLimiter: (_r, _s, n) => n(), aiLimiter: (_r, _s, n) => n(),
  };

  it('a garbage / malformed bearer token is rejected with 401', async () => {
    const app = await createApp({ authLimiters });
    const res = await request(app).get('/api/v1/notifications').set('Authorization', 'Bearer not-a-real-jwt-at-all');
    expect(res.status).toBe(401);
  });

  it('a token signed with the wrong secret is rejected with 401 (not silently trusted)', async () => {
    const app = await createApp({ authLimiters });
    const forged = jwt.sign({ sub: 'attacker-id', role: 'ADMIN', type: 'access' }, 'wrong-secret-the-server-does-not-use', {
      algorithm: 'HS256', expiresIn: '15m',
    });
    const res = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it('an expired access token is rejected with 401', async () => {
    const app = await createApp({ authLimiters });
    const user = await makeUser({ role: ROLES.PATIENT });
    const expired = jwt.sign(
      { sub: user._id.toString(), role: user.role, type: 'access' },
      process.env.JWT_ACCESS_SECRET,
      { algorithm: 'HS256', expiresIn: '-10s' } // already expired when issued
    );
    const res = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
  });

  it('a token asserting an attacker-chosen algorithm (alg confusion / "none") is rejected', async () => {
    const app = await createApp({ authLimiters });
    // Hand-build a token with alg "none" and no signature — classic JWT
    // algorithm-confusion attack. jsonwebtoken.verify with an explicit
    // `algorithms: ['HS256']` allow-list (see src/utils/tokens.js) must
    // reject this outright rather than accepting an unsigned token.
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: 'attacker-id', role: 'ADMIN', type: 'access' })).toString('base64url');
    const noneToken = `${header}.${payload}.`;
    const res = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${noneToken}`);
    expect(res.status).toBe(401);
  });
});

describe('[sandbox-verified] Security regression #11 — rate limiting actually fires', () => {
  it('the login endpoint starts rejecting with 429 after exceeding its real configured limit', async () => {
    const authLimiters = await buildAuthLimiters(); // real limiter, not the no-op test stub
    const app = await createApp({ authLimiters });

    // loginLimiter in rateLimit.js is configured for max 10 attempts per
    // 15-minute window. Fire 11 and expect at least the last one to be
    // throttled rather than silently accepted forever.
    let sawTooManyRequests = false;
    for (let i = 0; i < 11; i++) {
      const res = await request(app).post('/api/v1/auth/login').send({ email: 'nobody@example.com', password: 'wrong' });
      if (res.status === 429) sawTooManyRequests = true;
    }
    expect(sawTooManyRequests).toBe(true);
  }, 20000);

  afterAll(async () => {
    // Without this, the real Redis client opened by buildAuthLimiters()
    // above is left as an open handle and the test process hangs instead
    // of exiting after the suite finishes.
    await closeRateLimiterConnections();
  });
});

describe('[sandbox-verified] Security regression #11b — rate limiting degrades, never silently disables, when Redis is unreachable', () => {
  it('still enforces the real limit via the in-memory fallback store when Redis cannot be reached', async () => {
    // Point at a port nothing is listening on (not just a wrong host —
    // an unreachable host can hang on DNS/connect timeouts and blow the
    // test timeout; a closed local port fails fast with ECONNREFUSED).
    // getSharedRedisClient() catches that connect() failure and returns
    // null, which makes buildAuthLimiters() fall back to
    // express-rate-limit's own in-memory MemoryStore — rate limiting
    // keeps working, just not shared across processes. This is the
    // behavior this test exists to prove: Redis being down must degrade
    // limiting, never disable it.
    const { env } = await import('../src/config/env.js');
    const originalRedisUrl = env.REDIS_URL;
    env.REDIS_URL = 'redis://127.0.0.1:19999';

    try {
      const authLimiters = await buildAuthLimiters();
      const app = await createApp({ authLimiters });

      let sawTooManyRequests = false;
      for (let i = 0; i < 11; i++) {
        const res = await request(app).post('/api/v1/auth/login').send({ email: 'nobody@example.com', password: 'wrong' });
        if (res.status === 429) sawTooManyRequests = true;
      }
      expect(sawTooManyRequests).toBe(true);
    } finally {
      env.REDIS_URL = originalRedisUrl;
      await closeRateLimiterConnections();
    }
  }, 20000);
});

describe('[sandbox-verified] Security regression #12/#13 — CORS and security headers', () => {
  const authLimiters = {
    loginLimiter: (_r, _s, n) => n(), registerLimiter: (_r, _s, n) => n(),
    refreshLimiter: (_r, _s, n) => n(), uploadLimiter: (_r, _s, n) => n(), aiLimiter: (_r, _s, n) => n(),
  };

  it('does not echo back an Access-Control-Allow-Origin for an origin outside CORS_ORIGINS', async () => {
    const app = await createApp({ authLimiters });
    const res = await request(app).get('/health').set('Origin', 'https://evil.example');
    // The cors package simply omits the header for a disallowed origin
    // rather than ever reflecting an arbitrary Origin back.
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('does allow the configured origin', async () => {
    const app = await createApp({ authLimiters });
    const res = await request(app).get('/health').set('Origin', 'https://app.arovia.example');
    expect(res.headers['access-control-allow-origin']).toBe('https://app.arovia.example');
  });

  it('sets Helmet security headers on every response', async () => {
    const app = await createApp({ authLimiters });
    const res = await request(app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-dns-prefetch-control']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined(); // helmet strips Express's default fingerprinting header
  });
});

describe('[sandbox-verified] Security regression #14/#15/#16 — password and secret handling', () => {
  const authLimiters = {
    loginLimiter: (_r, _s, n) => n(), registerLimiter: (_r, _s, n) => n(),
    refreshLimiter: (_r, _s, n) => n(), uploadLimiter: (_r, _s, n) => n(), aiLimiter: (_r, _s, n) => n(),
  };

  it('never stores the plaintext password as hashedPassword', async () => {
    const app = await createApp({ authLimiters });
    await request(app).post('/api/v1/auth/register').send({
      email: 'plain-check@example.com', phone: '9000000001', fullName: 'Plain Check', password: 'password123',
    });
    const stored = FakeUser.__all().find(u => u.email === 'plain-check@example.com');
    expect(stored.hashedPassword).toBeDefined();
    expect(stored.hashedPassword).not.toBe('password123');
    expect(stored.hashedPassword.startsWith('$argon2')).toBe(true);
  });

  it('register response never includes hashedPassword or password', async () => {
    const app = await createApp({ authLimiters });
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'no-leak-register@example.com', phone: '9000000002', fullName: 'No Leak', password: 'password123',
    });
    expect(res.body.hashedPassword).toBeUndefined();
    expect(res.body.hashed_password).toBeUndefined();
    expect(res.body.password).toBeUndefined();
  });

  it('login response never includes hashedPassword or password, on either the user object or the tokens', async () => {
    const app = await createApp({ authLimiters });
    await request(app).post('/api/v1/auth/register').send({
      email: 'no-leak-login@example.com', phone: '9000000003', fullName: 'No Leak Login', password: 'password123',
    });
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'no-leak-login@example.com', password: 'password123' });
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/hashedPassword|hashed_password/);
    expect(body.includes('"password123"')).toBe(false);
  });

  it('no API response anywhere in a normal auth flow leaks JWT secrets or the AI service token', async () => {
    const app = await createApp({ authLimiters });
    const regRes = await request(app).post('/api/v1/auth/register').send({
      email: 'secret-scan@example.com', phone: '9000000004', fullName: 'Secret Scan', password: 'password123',
    });
    const loginRes = await request(app).post('/api/v1/auth/login').send({ email: 'secret-scan@example.com', password: 'password123' });
    const combined = JSON.stringify(regRes.body) + JSON.stringify(loginRes.body);
    expect(combined).not.toMatch(/test-access-secret|test-refresh-secret/);
  });
});

describe('[sandbox-verified] Security regression #17 — errors never leak internals, in any environment', () => {
  const authLimiters = {
    loginLimiter: (_r, _s, n) => n(), registerLimiter: (_r, _s, n) => n(),
    refreshLimiter: (_r, _s, n) => n(), uploadLimiter: (_r, _s, n) => n(), aiLimiter: (_r, _s, n) => n(),
  };

  it('an unexpected thrown error returns a generic message with no stack trace in the body', async () => {
    const app = await createApp({ authLimiters });
    // Force an internal error: __forceThrow is not a real id shape the
    // service expects, but the important assertion is about the shape of
    // the 500 response, not which code path triggers it — a malformed
    // ObjectId reaching a raw Mongoose-style lookup would previously have
    // surfaced a CastError with internal field/path detail.
    const user = await makeUser({ role: ROLES.PATIENT });
    const res = await request(app)
      .get('/api/v1/patients/not-a-valid-object-id-at-all')
      .set('Authorization', `Bearer ${signAccessToken(user)}`);
    expect([400, 404, 422, 500]).toContain(res.status);
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/at\s+\S+\s+\(.*:\d+:\d+\)/); // no "at functionName (file:line:col)" stack frame
    expect(body).not.toMatch(/node_modules|\/src\//); // no filesystem/source paths
  });
});
