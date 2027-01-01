import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';

// Two separate secrets (same reasoning as the original Python backend):
// an access-token secret leak must never let an attacker mint refresh
// tokens, and vice versa.
// Pinned everywhere a token is signed or verified. Without an explicit
// `algorithms` allow-list, jsonwebtoken will verify a token using
// whatever `alg` the token's own (attacker-controlled) header claims —
// the classic "algorithm confusion" class of JWT vulnerability. Both
// tokens in this app are HMAC-signed with a single shared secret, so
// HS256 is both the only algorithm ever used and the only one ever
// accepted.
const JWT_ALGORITHM = 'HS256';

export function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, type: 'access' },
    env.JWT_ACCESS_SECRET,
    { algorithm: JWT_ALGORITHM, expiresIn: `${env.JWT_ACCESS_EXPIRES_MIN}m` }
  );
}

export function signRefreshToken(user) {
  const jti = uuidv4();
  const token = jwt.sign(
    { sub: user._id.toString(), type: 'refresh', jti },
    env.JWT_REFRESH_SECRET,
    { algorithm: JWT_ALGORITHM, expiresIn: `${env.JWT_REFRESH_EXPIRES_DAYS}d` }
  );
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
  return { token, jti, expiresAt };
}

export function verifyAccessToken(token) {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: [JWT_ALGORITHM] });
  if (payload.type !== 'access') throw new Error('Not an access token');
  return payload;
}

export function verifyRefreshToken(token) {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: [JWT_ALGORITHM] });
  if (payload.type !== 'refresh') throw new Error('Not a refresh token');
  return payload;
}
