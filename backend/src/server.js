import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { buildAuthLimiters, closeRateLimiterConnections } from './middleware/rateLimit.js';
import { createApp } from './app.js';

async function main() {
  await connectDatabase();
  const authLimiters = await buildAuthLimiters();
  const app = await createApp({ authLimiters });

  const server = app.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Arovia Node backend listening on :${env.PORT} (${env.NODE_ENV})`);
  });

  // Without this, a deploy/restart (SIGTERM from the orchestrator) or a
  // Ctrl-C locally kills the process mid-request and leaves the Mongo
  // connection and rate-limiter's Redis client as orphaned handles —
  // harmless for a one-off dev run, but a container orchestrator sends
  // SIGTERM routinely on every rolling deploy, so production would leak
  // connections on every single release. http.Server#close() stops
  // accepting new connections but lets in-flight requests finish first.
  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    // eslint-disable-next-line no-console
    console.log(`${signal} received: closing server and connections...`);
    server.close(async () => {
      try {
        await closeRateLimiterConnections();
        await disconnectDatabase();
        // eslint-disable-next-line no-console
        console.log('Shutdown complete.');
        process.exit(0);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('Error during shutdown:', err.message);
        process.exit(1);
      }
    });
    // Force-exit if connections don't close cleanly within a bounded
    // time, rather than hanging the orchestrator's stop/kill cycle
    // forever on a stuck close() call.
    setTimeout(() => process.exit(1), 10_000).unref();
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch(err => {
  // eslint-disable-next-line no-console
  console.error('Fatal startup error:', err);
  process.exit(1);
});
