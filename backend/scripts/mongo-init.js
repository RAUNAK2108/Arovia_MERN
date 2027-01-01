// Idempotent MongoDB bootstrap, run via mongosh inside the mongo-init
// compose service (authenticated as the root user — see
// docker-compose.yml's mongo-init entrypoint):
//
//   1. Initiates the single-node replica set (required for checkout's
//      multi-document transaction — see orderService.js) if it isn't
//      already initiated.
//   2. Creates a least-privilege application DB user — readWrite on the
//      "arovia" database only, never an admin/cluster-wide role — so the
//      Node api/worker processes never need the root credentials.
//
// Safe to run on every `docker compose up`: both steps are no-ops if
// already done.

try {
  rs.status();
} catch (e) {
  rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: 'mongodb:27017' }] });
  // Give the single-node replica set a moment to elect itself primary
  // before the createUser call below, which needs a writable primary.
  sleep(3000);
}

const appUser = process.env.MONGO_APP_USERNAME;
const appPass = process.env.MONGO_APP_PASSWORD;
if (!appUser || !appPass) {
  throw new Error('MONGO_APP_USERNAME / MONGO_APP_PASSWORD must be set in the mongo-init service environment.');
}

const appDb = db.getSiblingDB('arovia');
try {
  appDb.createUser({
    user: appUser,
    pwd: appPass,
    // Least privilege: readWrite on "arovia" only. The application has
    // no legitimate reason to touch any other database, create/drop
    // databases, or manage other users/roles.
    roles: [{ role: 'readWrite', db: 'arovia' }],
  });
  print(`mongo-init: created application DB user "${appUser}" (readWrite on arovia).`);
} catch (e) {
  if (/already exists/.test(e.message)) {
    print(`mongo-init: application DB user "${appUser}" already exists — skipping (idempotent).`);
  } else {
    throw e;
  }
}
