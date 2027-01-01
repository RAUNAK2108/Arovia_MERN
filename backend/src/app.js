import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error.js';
import { normalizeRequestCase, snakeCaseResponses } from './middleware/caseConversion.js';
import { sanitizeMongoOperators } from './middleware/sanitizeInput.js';
import { buildAuthRouter } from './routes/auth.js';
import usersRouter from './routes/users.js';
import facilitiesRouter from './routes/facilities.js';
import patientsRouter from './routes/patients.js';
import appointmentsRouter from './routes/appointments.js';
import { buildDocumentsRouter } from './routes/documents.js';
import medicinesRouter from './routes/medicines.js';
import cartRouter from './routes/cart.js';
import ordersRouter from './routes/orders.js';
import remindersRouter from './routes/reminders.js';
import prescriptionsRouter from './routes/prescriptions.js';
import transactionsRouter from './routes/transactions.js';
import recordsRouter from './routes/records.js';
import referralsRouter from './routes/referrals.js';
import diagnosticsRouter from './routes/diagnostics.js';
import triageRouter from './routes/triage.js';
import dashboardRouter from './routes/dashboard.js';
import messagesRouter from './routes/messages.js';
import notificationsRouter from './routes/notifications.js';
import callsRouter from './routes/calls.js';
import { buildChatbotRouter } from './routes/chatbot.js';
import chwRouter from './routes/chw.js';
import analyticsRouter from './routes/analytics.js';
import ambulanceDispatchRouter from './routes/ambulanceDispatch.js';

export async function createApp({ authLimiters }) {
  const app = express();

  // Security headers (CSP, X-Content-Type-Options, HSTS, etc.) — this was
  // a flagged gap in the original FastAPI backend, which had no
  // equivalent middleware. Fixed by default here.
  app.use(helmet());
  // credentials: true is required for the refresh-token HttpOnly cookie
  // (see src/utils/authCookies.js) to be sent/received cross-origin by
  // the frontend's fetch calls — the browser rejects "credentials:
  // include" responses against a wildcard origin, so this only works
  // together with CORS_ORIGINS being an explicit allow-list (enforced in
  // production by config/env.js).
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use(normalizeRequestCase);
  // Strips any req.body/req.query/req.params key that looks like a MongoDB
  // operator ($ne, $gt, $where, ...) or a dotted path, before any route
  // handler or Zod schema sees it. See middleware/sanitizeInput.js.
  app.use(sanitizeMongoOperators);
  app.use(snakeCaseResponses);
  if (env.NODE_ENV !== 'test') app.use(morgan('combined'));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/ready', async (_req, res) => {
    const mongoose = (await import('mongoose')).default;
    res.json({ status: mongoose.connection.readyState === 1 ? 'ok' : 'not_ready' });
  });

  app.use('/api/v1/auth', buildAuthRouter(authLimiters));
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/facilities', facilitiesRouter);
  app.use('/api/v1/patients', patientsRouter);
  app.use('/api/v1/appointments', appointmentsRouter);
  app.use('/api/v1/documents', buildDocumentsRouter(authLimiters.uploadLimiter));
  app.use('/api/v1', medicinesRouter); // mounts /medicine-catalog and /pharmacies at root, matching the original API shape
  app.use('/api/v1/cart', cartRouter);
  app.use('/api/v1/orders', ordersRouter);
  app.use('/api/v1/reminders', remindersRouter);
  app.use('/api/v1/prescriptions', prescriptionsRouter);
  app.use('/api/v1/transactions', transactionsRouter);
  app.use('/api/v1/records', recordsRouter);
  app.use('/api/v1/referrals', referralsRouter);
  app.use('/api/v1/diagnostics', diagnosticsRouter);
  app.use('/api/v1/triage', triageRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/messages', messagesRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/calls', callsRouter);
  app.use('/api/v1/ambulance-dispatch', ambulanceDispatchRouter);
  app.use('/api/v1/chatbot', buildChatbotRouter(authLimiters.aiLimiter));
  app.use('/api/v1/chw', chwRouter);
  app.use('/api/v1', analyticsRouter);

  app.use((req, res) => res.status(404).json({ detail: 'Not found.' }));
  app.use(errorHandler);

  return app;
}
