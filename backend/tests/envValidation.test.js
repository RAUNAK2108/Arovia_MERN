import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// env.js runs its production-secret validation at module load time, so it
// can't be exercised by re-importing it in-process (ESM module caching,
// plus we don't want to mutate process.env.NODE_ENV mid-suite and affect
// every other test file). Each case spawns a short-lived Node process
// instead — slower, but it's the only way to genuinely test "does the
// process refuse to start".
const envPath = path.resolve(__dirname, '../src/config/env.js');

function tryLoadEnv(extraEnv) {
  try {
    execFileSync(
      process.execPath,
      ['--experimental-vm-modules', '-e', `import('${envPath}').then(() => process.exit(0)).catch(e => { console.error(e.message); process.exit(1); })`],
      { env: { ...process.env, ...extraEnv }, stdio: 'pipe' }
    );
    return { ok: true };
  } catch (err) {
    return { ok: false, stderr: err.stderr?.toString() || '' };
  }
}

describe('[sandbox-verified] Production env validation — refuses insecure defaults', () => {
  const baseProdEnv = {
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb://arovia_app:a-real-mongo-password-123@mongo-prod.internal:27017/arovia?replicaSet=rs0&authSource=arovia',
    REDIS_URL: 'redis://:a-real-redis-password-456@redis-prod.internal:6379',
    JWT_ACCESS_SECRET: 'a-real-random-access-secret-value-123',
    JWT_REFRESH_SECRET: 'a-real-random-refresh-secret-value-456',
    AI_SERVICE_TOKEN: 'a-real-random-internal-service-token-789',
    CORS_ORIGINS: 'https://app.arovia.example',
  };

  it('starts fine in production with strong, distinct secrets', () => {
    const result = tryLoadEnv(baseProdEnv);
    expect(result.ok).toBe(true);
  });

  it('refuses a placeholder JWT_ACCESS_SECRET in production', () => {
    const result = tryLoadEnv({ ...baseProdEnv, JWT_ACCESS_SECRET: 'changeme' });
    expect(result.ok).toBe(false);
    expect(result.stderr).toMatch(/JWT_ACCESS_SECRET/);
  });

  it('refuses the exact .env.example placeholder text', () => {
    const result = tryLoadEnv({ ...baseProdEnv, JWT_REFRESH_SECRET: 'replace-with-a-different-long-random-value' });
    expect(result.ok).toBe(false);
  });

  it('refuses identical access and refresh secrets', () => {
    const result = tryLoadEnv({ ...baseProdEnv, JWT_REFRESH_SECRET: baseProdEnv.JWT_ACCESS_SECRET });
    expect(result.ok).toBe(false);
    expect(result.stderr).toMatch(/must not be the same value/);
  });

  it('refuses a short secret even if not a known placeholder', () => {
    const result = tryLoadEnv({ ...baseProdEnv, JWT_ACCESS_SECRET: 'short' });
    expect(result.ok).toBe(false);
  });

  it('refuses a wildcard CORS_ORIGINS in production', () => {
    const result = tryLoadEnv({ ...baseProdEnv, CORS_ORIGINS: '*' });
    expect(result.ok).toBe(false);
    expect(result.stderr).toMatch(/CORS_ORIGINS/);
  });

  it('refuses a missing AI_SERVICE_TOKEN in production', () => {
    const result = tryLoadEnv({ ...baseProdEnv, AI_SERVICE_TOKEN: '' });
    expect(result.ok).toBe(false);
  });

  it('refuses RATE_LIMIT_DISABLED=1 in production', () => {
    const result = tryLoadEnv({ ...baseProdEnv, RATE_LIMIT_DISABLED: '1' });
    expect(result.ok).toBe(false);
    expect(result.stderr).toMatch(/RATE_LIMIT_DISABLED/);
  });

  it('refuses an unauthenticated MONGODB_URI in production (no credentials)', () => {
    const result = tryLoadEnv({ ...baseProdEnv, MONGODB_URI: 'mongodb://mongo-prod.internal:27017/arovia' });
    expect(result.ok).toBe(false);
    expect(result.stderr).toMatch(/MONGODB_URI/);
  });

  it('refuses the docker-compose dev-default Mongo password in production', () => {
    const result = tryLoadEnv({
      ...baseProdEnv,
      MONGODB_URI: 'mongodb://arovia_app:change_this_app_password_in_prod@mongo-prod.internal:27017/arovia',
    });
    expect(result.ok).toBe(false);
  });

  it('refuses an unauthenticated REDIS_URL in production (no credentials)', () => {
    const result = tryLoadEnv({ ...baseProdEnv, REDIS_URL: 'redis://redis-prod.internal:6379' });
    expect(result.ok).toBe(false);
    expect(result.stderr).toMatch(/REDIS_URL/);
  });

  it('refuses a production MONGODB_URI that still points at localhost', () => {
    const result = tryLoadEnv({ ...baseProdEnv, MONGODB_URI: 'mongodb://arovia_app:password123456@localhost:27017/arovia' });
    expect(result.ok).toBe(false);
  });

  it('does NOT apply these checks outside production (test env with test defaults still boots)', () => {
    const result = tryLoadEnv({ NODE_ENV: 'test', MONGODB_URI: 'mongodb://localhost:27017/arovia' });
    expect(result.ok).toBe(true);
  });
}, 30000);
