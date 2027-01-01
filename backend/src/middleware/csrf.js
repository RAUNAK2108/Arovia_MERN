import crypto from 'crypto';
import { ForbiddenError } from '../utils/errors.js';
import { getCsrfCookie } from '../utils/authCookies.js';

// Double-submit CSRF check for the two cookie-authenticated auth routes
// (refresh, logout). A cross-site attacker's forged request would carry
// the csrf_token cookie automatically (browsers do that), but same-origin
// policy stops them reading its value to also set the matching header —
// so a mismatch (or missing header) means the request didn't originate
// from a page that could actually read this cookie.
export function requireCsrfHeader(req, _res, next) {
  const cookieValue = getCsrfCookie(req);
  const headerValue = req.headers['x-csrf-token'];

  if (
    !cookieValue ||
    !headerValue ||
    typeof headerValue !== 'string' ||
    cookieValue.length !== headerValue.length ||
    !crypto.timingSafeEqual(Buffer.from(cookieValue), Buffer.from(headerValue))
  ) {
    throw new ForbiddenError('Missing or invalid CSRF token.');
  }
  next();
}
