import crypto from 'crypto';
import { env } from '../config/env.js';

// Refresh-token storage strategy: the access token stays in memory/
// localStorage on the frontend (short-lived, 15 min by default — an XSS
// that steals it has a small window). The long-lived refresh token is
// the one that matters for theft risk, so it never touches frontend JS
// at all: it's set as an HttpOnly cookie, scoped to only the auth
// routes, and the frontend never reads or stores its value.
//
// HttpOnly cookies are immune to JS-based reading (XSS can't steal
// them), but the browser attaches them automatically on matching
// requests — which reopens the CSRF door that the plain-Bearer-token
// design (see README's "Why there is no CSRF middleware" section) didn't
// need to worry about. So these two auth endpoints get a double-submit
// CSRF token on top of SameSite=Strict: a second, JS-readable cookie
// whose value the frontend must echo back in an X-CSRF-Token header.
// SameSite=Strict already blocks the cross-site request in modern
// browsers; the CSRF token is defense-in-depth for older/misconfigured
// clients and makes the protection explicit and testable.

const REFRESH_COOKIE_NAME = 'refresh_token';
const CSRF_COOKIE_NAME = 'csrf_token';
const AUTH_COOKIE_PATH = '/api/v1/auth';

function baseCookieOptions() {
  return {
    // Secure requires HTTPS — disabled outside production so local
    // http://localhost dev keeps working (browsers silently drop
    // Secure cookies set over plain http).
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
  };
}

export function issueCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function setAuthCookies(res, { refreshToken, csrfToken, maxAgeMs }) {
  const opts = { ...baseCookieOptions(), maxAge: maxAgeMs };
  // Scoped to the auth routes only — it has no reason to be sent on
  // every API call, unlike the Authorization header, and it's httpOnly
  // so the frontend never reads it directly anyway. A cookie's Path is
  // matched against the REQUEST url when the browser decides whether to
  // attach it, so scoping this to /api/v1/auth only affects which
  // requests carry it — it doesn't need to be any wider than that.
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, { ...opts, path: AUTH_COOKIE_PATH, httpOnly: true });
  // Path MUST be '/' here, not AUTH_COOKIE_PATH. A cookie's Path also
  // gates whether `document.cookie` exposes it to JS, and that check is
  // matched against the PAGE's own URL, not the URL of whatever the page
  // later fetches. The SPA is served at paths like /, /login,
  // /dashboard — never under /api/v1/auth — so scoping this one to
  // /api/v1/auth made it permanently invisible to the frontend's
  // `document.cookie` read: every refresh/logout call sent an empty
  // X-CSRF-Token header and was rejected by requireCsrfHeader. This
  // cookie carries no authentication power by itself (it's not the
  // refresh token), so widening its visibility doesn't weaken anything.
  res.cookie(CSRF_COOKIE_NAME, csrfToken, { ...opts, path: '/', httpOnly: false });
}

export function clearAuthCookies(res) {
  const opts = baseCookieOptions();
  res.clearCookie(REFRESH_COOKIE_NAME, { ...opts, path: AUTH_COOKIE_PATH });
  res.clearCookie(CSRF_COOKIE_NAME, { ...opts, path: '/' });
}

export function getRefreshTokenCookie(req) {
  return req.cookies?.[REFRESH_COOKIE_NAME];
}

export function getCsrfCookie(req) {
  return req.cookies?.[CSRF_COOKIE_NAME];
}
