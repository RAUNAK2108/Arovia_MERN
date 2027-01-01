import { User } from '../models/User.js';
import { Patient } from '../models/Patient.js';
import { Facility } from '../models/Facility.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { ROLES } from '../models/roles.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/tokens.js';
import { sha256 } from '../utils/hash.js';
import { ConflictError, UnauthorizedError, ValidationAppError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';

async function issueTokenPair(user) {
  const accessToken = signAccessToken(user);
  const { token: refreshToken, jti, expiresAt } = signRefreshToken(user);
  await RefreshToken.create({ userId: user._id, jti, tokenHash: sha256(refreshToken), expiresAt });
  // refreshToken is returned here for the route layer to set as an
  // HttpOnly cookie (see src/utils/authCookies.js) — it must never be
  // put in a JSON response body, and callers of this function must not
  // either.
  return { accessToken, refreshToken, tokenType: 'bearer', refreshExpiresAt: expiresAt };
}

/**
 * SECURITY: public self-registration is ALWAYS PATIENT, full stop. There
 * is no role parameter here — do not add one. Staff accounts (DOCTOR,
 * HEALTH_WORKER, FACILITY_ADMIN, ADMIN) are provisioned only through
 * userService.createByAdmin(), which is gated to ADMIN/FACILITY_ADMIN.
 * This directly re-implements the fix made in the original Python
 * backend after a registration privilege-escalation was found there —
 * do not regress it while porting other modules.
 */
export async function register({ email, phone, fullName, password, facilityId }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw new ConflictError('An account with this email already exists.');

  const user = await User.create({
    email: email.toLowerCase(),
    phone,
    fullName,
    hashedPassword: await hashPassword(password),
    role: ROLES.PATIENT,
    facilityId: null,
  });

  let homeFacilityId = facilityId || null;
  if (!homeFacilityId) {
    const anyFacility = await Facility.findOne({ isActive: true }).sort({ createdAt: 1 });
    homeFacilityId = anyFacility?._id || null;
  }
  if (homeFacilityId) {
    await Patient.create({ userId: user._id, homeFacilityId, fullName: user.fullName, phone: user.phone });
  }

  await recordAudit({ actorUserId: user._id, action: 'USER_REGISTERED', resourceType: 'user', resourceId: user._id.toString() });

  const tokens = await issueTokenPair(user);
  return { user, ...tokens };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() });
  // Deliberately identical error for "no such user" and "wrong password"
  // — distinguishing them lets an attacker enumerate registered emails.
  if (!user || !(await verifyPassword(user.hashedPassword, password))) {
    throw new UnauthorizedError('Incorrect email or password.');
  }
  if (!user.isActive) {
    throw new UnauthorizedError('This account has been deactivated.');
  }

  await recordAudit({ actorUserId: user._id, action: 'USER_LOGIN', resourceType: 'user', resourceId: user._id.toString() });

  const tokens = await issueTokenPair(user);
  return { user, ...tokens };
}

export async function refresh({ refreshToken }) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token.');
  }

  const stored = await RefreshToken.findOne({ jti: payload.jti });
  if (!stored || stored.revokedAt || stored.tokenHash !== sha256(refreshToken)) {
    // Reused/unknown/revoked refresh token — a strong signal of theft.
    // Revoke every other active token for this user as a precaution,
    // exactly like the original backend's rotation-reuse detection.
    if (stored) {
      await RefreshToken.updateMany({ userId: stored.userId, revokedAt: null }, { revokedAt: new Date() });
    }
    throw new UnauthorizedError('This refresh token is no longer valid. Please sign in again.');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new UnauthorizedError('Account is inactive or no longer exists.');

  // Rotation: revoke the used token, issue a brand new pair.
  const tokens = await issueTokenPair(user);
  stored.revokedAt = new Date();
  await stored.save();

  return { user, ...tokens };
}

export async function logout({ refreshToken }) {
  if (!refreshToken) return;
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    return; // already invalid/expired — nothing to revoke
  }
  await RefreshToken.updateOne({ jti: payload.jti }, { revokedAt: new Date() });
}

export function validateRegistrationInput({ email, phone, fullName, password }) {
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new ValidationAppError('A valid email is required.');
  if (!phone || phone.length < 10) throw new ValidationAppError('A valid phone number is required.');
  if (!fullName || fullName.trim().length < 1) throw new ValidationAppError('Full name is required.');
  if (!password || password.length < 8) throw new ValidationAppError('Password must be at least 8 characters.');
}
