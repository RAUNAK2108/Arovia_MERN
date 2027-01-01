import { Worker } from 'bullmq';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { redisConnection } from './queues/connection.js';
import { processDocumentJob } from './queues/documentProcessor.js';
import { processReminderDoseGeneration } from './queues/reminderProcessor.js';
import { scheduleReminderDoseGeneration } from './queues/reminderQueue.js';

async function main() {
  await connectDatabase();

  const documentWorker = new Worker('document-processing', processDocumentJob, {
    connection: redisConnection,
    concurrency: 2,
  });
  documentWorker.on('completed', job => console.log(`[worker] document-processing job ${job.id} completed`));
  documentWorker.on('failed', (job, err) => console.error(`[worker] document-processing job ${job?.id} failed:`, err.message));

  const reminderWorker = new Worker('reminder-dose-generation', processReminderDoseGeneration, {
    connection: redisConnection,
    concurrency: 1,
  });
  reminderWorker.on('completed', (job, result) => console.log(`[worker] reminder-dose-generation completed:`, JSON.stringify(result)));
  reminderWorker.on('failed', (job, err) => console.error('[worker] reminder-dose-generation failed:', err.message));

  await scheduleReminderDoseGeneration();

  // eslint-disable-next-line no-console
  console.log(`Arovia background worker listening on document-processing + reminder-dose-generation (${env.NODE_ENV})`);

  // Same reasoning as server.js: SIGTERM on every orchestrator restart,
  // not just a rare manual kill. Worker#close() waits for any in-flight
  // job to finish rather than abandoning it mid-processing (important
  // here specifically — an interrupted OCR job would leave a document
  // stuck in PROCESSING forever with no retry trigger).
  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    // eslint-disable-next-line no-console
    console.log(`${signal} received: closing workers and connections...`);
    try {
      await Promise.all([documentWorker.close(), reminderWorker.close()]);
      await redisConnection.quit();
      await disconnectDatabase();
      // eslint-disable-next-line no-console
      console.log('Worker shutdown complete.');
      process.exit(0);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Error during worker shutdown:', err.message);
      process.exit(1);
    }
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch(err => {
  // eslint-disable-next-line no-console
  console.error('Fatal worker startup error:', err);
  process.exit(1);
});
