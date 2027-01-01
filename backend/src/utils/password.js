import argon2 from 'argon2';

// argon2id, matching argon2-cffi's default in the original Python backend
// (the current OWASP-recommended variant — resistant to both GPU-cracking
// and side-channel attacks, unlike argon2i/argon2d alone).
const HASH_OPTIONS = { type: argon2.argon2id };

export async function hashPassword(plain) {
  return argon2.hash(plain, HASH_OPTIONS);
}

export async function verifyPassword(hash, plain) {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    // Malformed hash, wrong algorithm, etc. — treat as "does not match"
    // rather than throwing, so a bad hash can never be an auth bypass.
    return false;
  }
}
