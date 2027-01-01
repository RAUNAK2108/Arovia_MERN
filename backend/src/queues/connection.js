import IORedis from 'ioredis';
import { env } from '../config/env.js';

// BullMQ requires maxRetriesPerRequest: null on the connection it's given
// (its own internal retry/blocking-command logic conflicts with ioredis's
// default retry behavior otherwise) — this is a BullMQ-documented
// requirement, not a stylistic choice.
export const redisConnection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
