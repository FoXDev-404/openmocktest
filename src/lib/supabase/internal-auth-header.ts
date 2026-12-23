export const INTERNAL_AUTH_HEADER = 'x-omt-verified-user';
export const INTERNAL_AUTH_TTL_MS = 5_000;

export type VerifiedUser = {
  id: string;
  email?: string;
};

type InternalAuthPayload = {
  id: string;
  email?: string;
  exp: number;
};

export type SignInternalAuthOptions = {
  secret?: string;
  now?: number;
  ttlMs?: number;
};

export type VerifyInternalAuthOptions = {
  secret?: string;
  now?: number;
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

function getInternalAuthSecret(override?: string): string | null {
  const raw = override ?? process.env.INTERNAL_AUTH_HEADER_SECRET;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array<ArrayBuffer> | null {
  if (!input || !BASE64URL_RE.test(input)) return null;
  const padded = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(input.length / 4) * 4, '=');
  try {
    const binary = atob(padded);
    const buffer = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage],
  );
}

/**
 * Signs a verified user identity into a short-lived HMAC-SHA256 header value.
 * Returns null if the server-only signing secret is not configured.
 */
export async function signInternalAuthHeader(
  user: VerifiedUser,
  options?: SignInternalAuthOptions,
): Promise<string | null> {
  const secret = getInternalAuthSecret(options?.secret);
  if (!secret || !user.id) return null;

  const now = options?.now ?? Date.now();
  const ttlMs = options?.ttlMs ?? INTERNAL_AUTH_TTL_MS;
  const payload: InternalAuthPayload = {
    id: user.id,
    ...(user.email !== undefined ? { email: user.email } : {}),
    exp: now + ttlMs,
  };

  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret, 'sign');
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  return `${payloadB64}.${toBase64Url(new Uint8Array(signature))}`;
}

/**
 * Verifies a signed internal auth header using constant-time Web Crypto HMAC-SHA256
 * and checks that its short expiration timestamp has not passed.
 */
export async function verifyInternalAuthHeader(
  headerValue: string | null | undefined,
  options?: VerifyInternalAuthOptions,
): Promise<VerifiedUser | null> {
  if (!headerValue || typeof headerValue !== 'string') return null;

  const secret = getInternalAuthSecret(options?.secret);
  if (!secret) return null;

  const parts = headerValue.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const sigBytes = fromBase64Url(sigB64);
  if (!sigBytes) return null;

  const key = await importHmacKey(secret, 'verify');
  const valid = await crypto.subtle.verify('HMAC', key, sigBytes, encoder.encode(payloadB64));
  if (!valid) return null;

  const payloadBytes = fromBase64Url(payloadB64);
  if (!payloadBytes) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(decoder.decode(payloadBytes));
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (typeof record.id !== 'string' || record.id.length === 0) return null;
  if (record.email !== undefined && typeof record.email !== 'string') return null;
  if (typeof record.exp !== 'number' || !Number.isFinite(record.exp)) return null;

  const now = options?.now ?? Date.now();
  if (record.exp <= now) return null;

  return {
    id: record.id,
    email: record.email,
  };
}
