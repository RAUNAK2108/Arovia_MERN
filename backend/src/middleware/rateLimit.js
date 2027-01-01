import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { createClient } from 'redis';
import { env } from '../config/env.js';

let sharedRedisClient = null;

async function getSharedRedisClient() {
  if (env.RATE_LIMIT_DISABLED) return null;
  if (sharedRedisClient) return sharedRedisClient;
  const client = createClient({
    url: env.REDIS_URL,
    socket: {
      // node-redis's default reconnect strategy retries forever with
      // backoff — against a closed port (Redis genuinely down, not just
      // slow), connect() then never rejects and this function hangs
      // instead of falling back to the in-memory store. A bounded
      // connect timeout plus "give up after a few tries" turns that into
      // a real, timely failure so the in-memory fallback below actually
      // gets reached instead of hanging the whole server's startup.
      connectTimeout: 3000,
      reconnectStrategy: (retries) => (retries >= 2 ? new Error('Redis unreachable — giving up.') : 200),
    },
  });
  client.on('error', () => {}); // swallow — connect() below handles the failure path
  try {
    await client.connect();
    sharedRedisClient = client;
    return client;
  } catch {
    // Same fallback behavior as the original Python rate limiter: if
    // Redis is unreachable at startup, fall back to express-rate-limit's
    // built-in in-memory store rather than blocking all traffic. A
    // single-instance deployment still gets real protection, just not
    // shared across processes/replicas.
    await client.disconnect().catch(() => {});
    return null;
  }
}

// Exposed so tests (and a future graceful-shutdown handler) can close the
// shared Redis connection cleanly instead of leaving an open handle.
export async function closeRateLimiterConnections() {
  if (sharedRedisClient) {
    await sharedRedisClient.quit().catch(() => {});
    sharedRedisClient = null;
  }
}

// Must be awaited once during server startup (see server.js) before these
// limiters are mounted, since the Redis store can't be swapped in after
// express-rate-limit has already been constructed with a store.
export async function buildAuthLimiters() {
  const client = await getSharedRedisClient();

  // Each limiter needs its OWN RedisStore instance. express-rate-limit
  // enforces this (ERR_ERL_STORE_REUSE) because a shared store means a
  // shared keyspace: without a distinct prefix, a hit against /register
  // and a hit against /login would increment the exact same Redis
  // counters, so exceeding one limiter's max could silently trip a
  // completely different endpoint's limit (or let one quietly "use up"
  // another's budget). One client connection is still reused — only the
  // store wrapper (and its key prefix) needs to be per-limiter.
  const makeStore = (prefix) =>
    client ? new RedisStore({ prefix: `rl:${prefix}:`, sendCommand: (...args) => client.sendCommand(args) }) : undefined;

  const make = ({ name, windowMs, max, message, keyGenerator }) =>
    rateLimit({
      windowMs,
      max,
      standardHeaders: true,
      legacyHeaders: false,
      store: makeStore(name),
      message: { detail: message },
      ...(keyGenerator && { keyGenerator }),
    });

  return {
    loginLimiter: make({ name: 'login', windowMs: 15 * 60 * 1000, max: 10, message: 'Too many login attempts. Please wait and try again.' }),
    registerLimiter: make({ name: 'register', windowMs: 60 * 60 * 1000, max: 5, message: 'Too many accounts created from this network. Please try again later.' }),
    refreshLimiter: make({ name: 'refresh', windowMs: 15 * 60 * 1000, max: 30, message: 'Too many refresh attempts. Please try again later.' }),
    // Each successful upload costs a real OCR pass (Tesseract) plus an AI
    // service round-trip — this isn't free compute, so it gets its own
    // limit distinct from the auth endpoints above.
    uploadLimiter: make({ name: 'upload', windowMs: 60 * 60 * 1000, max: 30, message: 'Too many document uploads from this network. Please try again later.' }),
    // AI/chatbot calls are the most expensive request in the app (LLM
    // round-trip) and are keyed per-authenticated-user rather than per-IP:
    // rural clinics/shared NAT networks would otherwise throttle every
    // patient behind the same router after one or two chatty users.
    aiLimiter: make({
      name: 'ai',
      windowMs: 60 * 60 * 1000,
      max: env.AI_RATE_LIMIT_PER_HOUR,
      message: 'You have reached the hourly limit for the AI assistant. Please try again later.',
      keyGenerator: (req) => req.user._id.toString(),
    }),
  };
}
