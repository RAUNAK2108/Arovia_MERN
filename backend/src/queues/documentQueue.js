import { Queue } from 'bullmq';
import { redisConnection } from './connection.js';

export const documentQueue = new Queue('document-processing', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 86400 }, // keep completed jobs 1 day for debugging, then drop
    removeOnFail: false, // keep failed jobs so OCR_FAILED documents are traceable
  },
});

export async function enqueueDocumentProcessing(documentId) {
  await documentQueue.add('process-document', { documentId }, { jobId: `doc-${documentId}` });
}
