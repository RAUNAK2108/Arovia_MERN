# Arovia — Node/Express + MongoDB backend (MERN migration)

> Product branding note: a rebrand to "MedRelay" was explored for a
> short time and briefly applied across the frontend/backend/docs. A
> later instruction reversed that decision — **Arovia remains the
> official product name** — so every user-facing string, the page
> title/favicon/manifest, and this README were reverted back to Arovia.
> The MongoDB database name (`arovia`) and the `arovia_root`/`arovia_app`
> DB usernames in `docker-compose.yml`/`scripts/mongo-init.js` were never
> part of that churn either way — they're internal infrastructure
> identifiers no user ever sees, so there was nothing to revert there.

This is a **from-scratch port** of the original FastAPI + PostgreSQL backend
to Node/Express + MongoDB, per the architecture decision to go true MERN.
The Python FastAPI service is **not being deleted** — it stays running as an
internal microservice for OCR (Tesseract) and future AI/ML work; this Node
service will proxy to it rather than reimplementing OCR in JavaScript.

## What's actually implemented here (be precise about this)

Every module the frontend calls is now built: auth, RBAC/admin user
provisioning, patients, facilities (+ nearby-facilities via the real
OpenStreetMap Overpass API), appointments (+ double-booking prevention),
documents/OCR (+ BullMQ async pipeline to the Python AI service),
medicine catalog, pharmacies, cart, orders/checkout (+ a real Mongo
transaction + atomic stock decrement), payments (provider abstraction,
honestly "unconfigured" by default), transactions, digital prescriptions,
medicine reminders (+ BullMQ hourly dose generation), clinical
records/timeline, referrals (+ status-transition enforcement), diagnostics,
triage (calls the real AI service), dashboard aggregation, messaging
(+ care-contacts IDOR guard), notifications, calls (status-tracking only,
no WebRTC media), chatbot (calls the real AI service), CHW/home visits,
and leaner versions of gap-analysis and care-pathway (see below).

**Deliberately leaner than the original, not a 1:1 port**: CHW dashboard,
gap-analysis village view, and care-pathway are simplified aggregations —
real queries, real facility/patient scoping, but without every analytical
helper the original Python services had. This was an explicit scope
tradeoff for "simpler," not a shortcut taken silently.

**Not built**: FHIR export, real SMS/email/WhatsApp/push notification
providers (notifications persist in-app only), a real payment gateway,
real WebRTC call media.

## Testing — read this before trusting a green checkmark

Two separate test suites exist, for a specific reason:

- **`npm test`** — the real suite, against an in-memory MongoDB via
  `mongodb-memory-server`. This is the trustworthy one. It needs normal
  internet access (to download the `mongod` binary on first run) that the
  sandbox this backend was built in did **not** have.
- **`npm run test:sandbox-verify`** — a second suite that mocks the
  Mongoose models with a minimal in-memory fake
  (`tests/fakeModel.js`). This exists *only* because the sandbox
  couldn't reach MongoDB's binary CDN, and was the only way to actually
  execute and verify the real service/route logic here. It covers the
  same security-critical properties (registration role-escalation,
  facility-admin role-grant restriction, patient IDOR, doctor
  double-booking) and all 11 assertions pass.

**Run `npm test` yourself** once you have this checked out — that's the
suite that proves it against real MongoDB, and it's the one to keep
building on/trusting going forward, not the sandbox fallback.

## Security decisions carried over from the FastAPI backend's audit

- Public `POST /auth/register` **always** creates a `PATIENT` — there is
  no `role` field the client can set. Staff accounts are provisioned only
  via `POST /users` (ADMIN/FACILITY_ADMIN gated).
- A `FACILITY_ADMIN` can only grant `DOCTOR`/`HEALTH_WORKER` roles at
  their own facility — never `ADMIN` or another `FACILITY_ADMIN`.
- `helmet()` is applied for security headers (CSP, HSTS, etc.) — this was
  a flagged gap in the original FastAPI backend, fixed by default here.
- Refresh tokens are stored **hashed** (SHA-256), never raw; reuse of an
  already-rotated-out refresh token revokes every other active token for
  that user (theft-detection behavior).
- NoSQL operator injection: `sanitizeMongoOperators` middleware strips
  any `$`-prefixed key or dotted path from `req.body`/`req.query`/
  `req.params`, at any nesting depth, before any route handler or Zod
  schema runs — closes the `{"email": {"$ne": null}}`-style auth bypass
  class. See `tests/sanitizeInput.test.js`.
- JWT algorithm is pinned to `HS256` via an explicit `algorithms: [...]`
  allow-list on every `jwt.verify()` call — without it, `jsonwebtoken`
  would accept whatever `alg` the token's own (attacker-controlled)
  header claims, including `none`. See `tests/securityRegression.test.js`
  ("alg confusion / none").
- Internal service-to-service auth (Node → Python AI/OCR service) uses
  `secrets.compare_digest` for the shared-token check, not `!=`, to avoid
  a timing side-channel on the comparison.

### Token storage: hybrid access-token-header / refresh-token-cookie design

Two different storage strategies for the two tokens, deliberately:

- **Access token** (short-lived, 15 min default): returned in the JSON
  body on login/refresh, held by the frontend in `localStorage`
  (`lib/api.ts`'s `authStore`), sent as a `Bearer` token in the
  `Authorization` header on every call — unchanged from the original
  design. An XSS could steal it, but its ~15 minute lifetime bounds the
  damage, and it's never an ambient browser-attached credential, so it
  carries no CSRF exposure.
- **Refresh token** (long-lived, 30 days default — the one actually
  worth protecting, since it's what an attacker would want to mint
  sessions indefinitely): set as an `HttpOnly` cookie
  (`src/utils/authCookies.js`), scoped to the `/api/v1/auth` path only,
  `SameSite=Strict`, `Secure` in production. It is **never** present in
  any JSON response body and the frontend never reads or stores its
  value directly — page JS (and therefore XSS) cannot read it at all.

This is a deliberately *partial*, scoped migration — only the
long-lived credential moved to a cookie, the short-lived one didn't —
because migrating both at once, or migrating inconsistently, produces a
confusing hybrid that's harder to reason about than either pure design.
See `git blame`/this file's history for the fuller trade-off analysis
that led here.

**CSRF, reopened and re-closed**: an `HttpOnly` cookie is sent by the
browser automatically on a matching request, which is exactly the
ambient-credential channel CSRF exploits — so the two routes that now
read from that cookie (`POST /auth/refresh`, `POST /auth/logout`) get a
double-submit CSRF check (`src/middleware/csrf.js`, `requireCsrfHeader`):
a second, JS-readable `csrf_token` cookie whose value the frontend must
echo back in an `X-CSRF-Token` header, compared with
`crypto.timingSafeEqual`. `SameSite=Strict` already blocks the
cross-site request in modern browsers; the CSRF token is defense in
depth for older/misconfigured clients. Every other route is still pure
`Authorization`-header auth with no ambient credential, so it still
needs no CSRF protection — the reasoning from the original version of
this section still holds for the rest of the API, just not for these
two routes anymore.

**Frontend contract change this requires**: the frontend must send
`credentials: 'include'` on `/auth/login`, `/auth/refresh` and
`/auth/logout` (so the browser attaches/receives the cookies), and must
read the `csrf_token` cookie itself to set `X-CSRF-Token` on the latter
two. `cors({ credentials: true })` plus an exact `CORS_ORIGINS`
allow-list (already required, see env validation above) make this safe
— a wildcard CORS origin is incompatible with credentialed requests and
browsers refuse to send them to one anyway.

**Residual risk**: an XSS on the frontend can still steal the access
token out of `localStorage` and act as the user for its ~15 minute
lifetime, and could trigger a same-origin `fetch('/auth/refresh',
{credentials:'include'})` from within the page (XSS runs same-origin,
so SameSite/CSRF don't stop it) to keep minting fresh access tokens —
CSRF protection stops a *different site* from doing this, not injected
same-origin script. The frontend XSS audit (no `dangerouslySetInnerHTML`,
no `eval`, React's default escaping intact everywhere) is what actually
closes that door, not the cookie migration by itself. Refresh-token
reuse detection (`authService` — reusing an already-rotated-out refresh
token revokes every other active token for that user) remains the
backstop if a refresh token is ever exfiltrated by some other means.

## MongoDB schema design notes

Relational integrity (foreign keys, cascades, unique constraints) that
Postgres enforced at the database level is now enforced **in the
service layer** — this is the real tradeoff of choosing Mongo for this
data, flagged before the migration started. Every reference (User→Facility,
Patient→User/Facility, Appointment→Patient/Facility/User) is an `ObjectId`
reference, not embedded, specifically so:
- Data isn't duplicated across documents (a facility name change doesn't
  require fixing every place it was embedded).
- Each entity is still independently queryable/indexable.

The doctor-conflict check (appointments) and the patient/facility
self-scoping checks (`getForAccess`) are the application-level
replacements for what Postgres constraints used to guarantee — they're
unit-tested, but they don't have the same "impossible to bypass, even
by accident, from any code path" guarantee a DB constraint has. Keep
that in mind if you add a new write path to these collections later —
route it through the existing service functions, don't write directly
to the model.

## Running the full stack (fastest path to real MongoDB)

This repo and `arovia-ai-service` must sit as sibling folders for the compose file's relative build path to resolve:

```
some-folder/
├── arovia-mern-backend/   (this repo)
└── arovia-ai-service/
```

```bash
cd arovia-mern-backend
export JWT_ACCESS_SECRET=$(openssl rand -hex 32)
export JWT_REFRESH_SECRET=$(openssl rand -hex 32)
export AI_SERVICE_TOKEN=$(openssl rand -hex 32)
# MongoDB and Redis now require authentication even in local Docker use
# (see docker-compose.yml) — generate real credentials for these too,
# never reuse the placeholders from .env.example.
export MONGO_ROOT_USERNAME=arovia_root
export MONGO_ROOT_PASSWORD=$(openssl rand -hex 24)
export MONGO_APP_USERNAME=arovia_app
export MONGO_APP_PASSWORD=$(openssl rand -hex 24)
export REDIS_PASSWORD=$(openssl rand -hex 24)
docker compose up -d
# Point MONGODB_URI/REDIS_URL at the credentials above before seeding —
# e.g. in a local .env file:
#   MONGODB_URI=mongodb://$MONGO_APP_USERNAME:$MONGO_APP_PASSWORD@localhost:27017/arovia?replicaSet=rs0&authSource=arovia
#   (MongoDB isn't published to the host by default — see the commented
#   "ports:" line in docker-compose.yml if you need host-side access)
npm run seed               # populate demo data
```

This starts MongoDB **as a single-node replica set, with authentication enabled** (required — checkout's transaction fails on a plain standalone `mongod`, see `orderService.js`), password-protected Redis, the Node API, the Node worker, and the AI/OCR service, all wired together. `mongo-init` bootstraps the replica set and creates a least-privilege `arovia_app` database user (readWrite on `arovia` only) — the api/worker containers never use the root credentials.

The frontend isn't part of this compose file (it's a separate repo/image) — run it either as a plain dev server:

```bash
cd ../arovia-frontend   # or wherever the frontend repo sits
echo "VITE_API_URL=http://localhost:8000/api/v1" > .env
npm install && npm run dev
```

or as its own Docker image, in which case `VITE_API_URL` (build-time, baked into the JS bundle) and `API_ORIGIN` (runtime, used only to render the nginx CSP's `connect-src`) must name the **same** backend origin:

```bash
docker build --build-arg VITE_API_URL=http://localhost:8000/api/v1 -t arovia-frontend .
docker run -p 5173:80 -e API_ORIGIN=http://localhost:8000 arovia-frontend
```

This is the one piece I could not run or verify myself — this sandbox has no network path to MongoDB's binary CDN (confirmed directly: `fastdl.mongodb.org` returns `403 host_not_allowed` from here). Everything else — the Node server's startup sequence, the real AI service, the real BullMQ+Redis pipeline, the frontend dev server — has been started and confirmed working for real in this sandbox; only the MongoDB-backed request/response cycle is unverified beyond the Jest fake-Mongo suite below.

## Running without Docker

```bash
cp .env.example .env      # then fill in real secrets
npm install
npm test                  # real suite, needs internet for mongodb-memory-server
npm run dev                # requires a running MongoDB (replica set) + Redis
npm run worker             # separate process, in another terminal
npm run seed                # after MongoDB is up
```
