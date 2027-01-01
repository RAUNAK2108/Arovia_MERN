import { Queue } from 'bullmq';
import { redisConnection } from './connection.js';

export const reminderQueue = new Queue('reminder-dose-generation', { connection: redisConnection });

export async function scheduleReminderDoseGeneration() {
  // BullMQ repeatable job — the Node equivalent of Celery's
  // beat_schedule={"generate-doses-every-hour": ...}. Calling this again
  // with the same repeat config is idempotent (BullMQ dedupes by pattern).
  await reminderQueue.add(
    'generate-due-doses',
    {},
    { repeat: { every: 60 * 60 * 1000 }, jobId: 'generate-due-doses-hourly' }
  );
}
