import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  INTERNAL_AUTH_TTL_MS,
  signInternalAuthHeader,
  verifyInternalAuthHeader,
} from '@/lib/supabase/internal-auth-header';

describe('internal-auth-header HMAC-SHA256 signing and verification', () => {
  const originalSecret = process.env.INTERNAL_AUTH_HEADER_SECRET;
  const secret = 'test-hmac-secret-32-bytes-minimum-value';

  beforeEach(() => {
    process.env.INTERNAL_AUTH_HEADER_SECRET = secret;
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.INTERNAL_AUTH_HEADER_SECRET;
    else process.env.INTERNAL_AUTH_HEADER_SECRET = originalSecret;
  });

  it('signs and verifies a user identity with email within the TTL window', async () => {
    const now = 1_700_000_000_000;
    const token = await signInternalAuthHeader(
      { id: 'user-123', email: 'student@example.com' },
      { now },
    );
    expect(token).toBeTruthy();

    const verified = await verifyInternalAuthHeader(token, { now: now + INTERNAL_AUTH_TTL_MS - 1 });
    expect(verified).toEqual({ id: 'user-123', email: 'student@example.com' });
  });

  it('signs and verifies a user identity without an email', async () => {
    const now = 1_700_000_000_000;
    const token = await signInternalAuthHeader({ id: 'user-no-email' }, { now });
    expect(token).toBeTruthy();

    const verified = await verifyInternalAuthHeader(token, { now: now + 100 });
    expect(verified).toEqual({ id: 'user-no-email', email: undefined });
  });

  it('rejects expired headers at or after the expiration timestamp', async () => {
    const now = 1_700_000_000_000;
    const token = await signInternalAuthHeader(
      { id: 'user-exp', email: 'exp@example.com' },
      { now, ttlMs: 5_000 },
    );
    expect(token).toBeTruthy();

    expect(await verifyInternalAuthHeader(token, { now: now + 5_000 })).toBeNull();
    expect(await verifyInternalAuthHeader(token, { now: now + 10_000 })).toBeNull();
  });

  it('rejects tampered payloads, forged signatures, and malformed headers', async () => {
    const now = 1_700_000_000_000;
    const token = await signInternalAuthHeader(
      { id: 'user-1', email: 'student@example.com' },
      { now },
    );
    if (!token) throw new Error('Expected signed token.');
    const [payloadB64, sigB64] = token.split('.');

    // Tampered payload with original signature
    const forgedPayload = Buffer.from(
      JSON.stringify({ id: 'admin-999', email: 'admin@example.com', exp: now + 5_000 }),
    ).toString('base64url');
    expect(await verifyInternalAuthHeader(`${forgedPayload}.${sigB64}`, { now })).toBeNull();

    // Tampered signature
    const flippedSig = `${sigB64?.slice(0, -1)}${sigB64?.endsWith('A') ? 'B' : 'A'}`;
    expect(await verifyInternalAuthHeader(`${payloadB64}.${flippedSig}`, { now })).toBeNull();

    // Wrong secret
    expect(
      await verifyInternalAuthHeader(token, { secret: 'different-secret-value', now }),
    ).toBeNull();

    // Malformed strings
    expect(await verifyInternalAuthHeader('', { now })).toBeNull();
    expect(await verifyInternalAuthHeader('not-a-valid-token', { now })).toBeNull();
    expect(await verifyInternalAuthHeader('a.b.c', { now })).toBeNull();
    expect(await verifyInternalAuthHeader('!invalid!.!sig!', { now })).toBeNull();
  });

  it('returns null safely when INTERNAL_AUTH_HEADER_SECRET is missing or blank', async () => {
    delete process.env.INTERNAL_AUTH_HEADER_SECRET;
    expect(await signInternalAuthHeader({ id: 'user-1' })).toBeNull();
    expect(await verifyInternalAuthHeader('abc.def')).toBeNull();

    process.env.INTERNAL_AUTH_HEADER_SECRET = '   ';
    expect(await signInternalAuthHeader({ id: 'user-1' })).toBeNull();
    expect(await verifyInternalAuthHeader('abc.def')).toBeNull();
  });
});
