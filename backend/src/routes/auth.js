import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { requireCsrfHeader } from '../middleware/csrf.js';
import { registerSchema, loginSchema } from '../schemas/authSchemas.js';
import * as authService from '../services/authService.js';
import { env } from '../config/env.js';
import { setAuthCookies, clearAuthCookies, getRefreshTokenCookie, issueCsrfToken } from '../utils/authCookies.js';
import { UnauthorizedError } from '../utils/errors.js';

function refreshCookieMaxAgeMs() {
  return env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000;
}

// The refresh token is set as an HttpOnly cookie and NEVER included in a
// JSON response body (see src/utils/authCookies.js for why). Only the
// short-lived access token goes in the body, for the frontend to hold in
// memory/localStorage as before.
function sendTokenResponse(res, status, { accessToken, refreshToken, tokenType }) {
  const csrfToken = issueCsrfToken();
  setAuthCookies(res, { refreshToken, csrfToken, maxAgeMs: refreshCookieMaxAgeMs() });
  res.status(status).json({ accessToken, tokenType });
}

export function buildAuthRouter({ loginLimiter, registerLimiter, refreshLimiter }) {
  const router = Router();

  router.post('/register', registerLimiter, validateBody(registerSchema), asyncHandler(async (req, res) => {
    const { email, phone, fullName, password, facilityId } = req.body;
    const { user } = await authService.register({ email, phone, fullName, password, facilityId });
    res.status(201).json(user);
  }));

  router.post('/login', loginLimiter, validateBody(loginSchema), asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const tokens = await authService.login({ email, password });
    sendTokenResponse(res, 200, tokens);
  }));

  // No request body — the refresh token comes from the HttpOnly cookie,
  // never from JS-readable storage. requireCsrfHeader guards against a
  // cross-site request riding on that cookie (see middleware/csrf.js).
  router.post('/refresh', refreshLimiter, requireCsrfHeader, asyncHandler(async (req, res) => {
    const refreshToken = getRefreshTokenCookie(req);
    if (!refreshToken) throw new UnauthorizedError('No refresh token was provided.');
    const tokens = await authService.refresh({ refreshToken });
    sendTokenResponse(res, 200, tokens);
  }));

  router.post('/logout', authenticate, requireCsrfHeader, asyncHandler(async (req, res) => {
    const refreshToken = getRefreshTokenCookie(req);
    await authService.logout({ refreshToken });
    clearAuthCookies(res);
    res.status(204).send();
  }));

  router.get('/me', authenticate, asyncHandler(async (req, res) => {
    res.json(req.user);
  }));

  return router;
}
