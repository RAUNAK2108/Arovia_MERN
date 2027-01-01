import { verifyAccessToken } from '../utils/tokens.js';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';
import { User } from '../models/User.js';
import { asyncHandler } from './error.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new UnauthorizedError('Missing or invalid Authorization header.');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new UnauthorizedError('Invalid or expired access token.');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new UnauthorizedError('Account is inactive or no longer exists.');
  }

  req.user = user;
  next();
});

// RBAC gate — mirrors the original core/permissions.py require_roles().
// Usage: router.post('/users', authenticate, requireRoles('ADMIN', 'FACILITY_ADMIN'), handler)
export function requireRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new ForbiddenError('You do not have permission to perform this action.');
    }
    next();
  };
}
