import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TURNSTILE_TIMEOUT_MS = 5000;

export type TurnstileResult =
  | { ok: true; skipped: boolean }
  | { ok: false; status: 403 | 503; code: string; message: string };

function getTurnstileSecret(): string | null {
  try {
    const cfSecret = getCloudflareContext().env.TURNSTILE_SECRET_KEY?.trim();
    if (cfSecret) return cfSecret;
  } catch {
    // Outside Cloudflare Workers runtime; fall back to process.env.
  }
  const envSecret = process.env.TURNSTILE_SECRET_KEY?.trim();
  return envSecret || null;
}

export async function verifyTurnstileToken(
  token: string | undefined,
  remoteIp?: string,
): Promise<TurnstileResult> {
  const secret = getTurnstileSecret();
  if (!secret) {
    return { ok: true, skipped: true };
  }

  const trimmed = token?.trim();
  if (!trimmed) {
    return {
      ok: false,
      status: 403,
      code: 'TURNSTILE_REQUIRED',
      message: 'Verification challenge is required. Please refresh and try again.',
    };
  }

  const body = new URLSearchParams({ secret, response: trimmed });
  if (remoteIp && remoteIp !== 'local') {
    body.set('remoteip', remoteIp);
  }

  try {
    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: 503,
        code: 'TURNSTILE_UNAVAILABLE',
        message: 'Could not verify submission right now. Please try again.',
      };
    }

    const payload: unknown = await response.json();
    const success =
      typeof payload === 'object' &&
      payload !== null &&
      'success' in payload &&
      payload.success === true;

    if (!success) {
      return {
        ok: false,
        status: 403,
        code: 'TURNSTILE_FAILED',
        message: 'Verification failed. Please try again.',
      };
    }

    return { ok: true, skipped: false };
  } catch {
    return {
      ok: false,
      status: 503,
      code: 'TURNSTILE_UNAVAILABLE',
      message: 'Could not verify submission right now. Please try again.',
    };
  }
}
