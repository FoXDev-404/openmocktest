import 'server-only';

import { createHash } from 'node:crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { istDateString } from '@/server/daily-quiz';
import { fail, NO_STORE_HEADERS } from '@/server/http';

export interface CloudflareRateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

declare global {
  interface CloudflareEnv {
    PAPER_START_LIMITER?: CloudflareRateLimitBinding;
    GUEST_GRADE_LIMITER?: CloudflareRateLimitBinding;
    QUESTION_REPORT_LIMITER?: CloudflareRateLimitBinding;
    QUESTION_REPORT_TARGET_LIMITER?: CloudflareRateLimitBinding;
    TURNSTILE_SECRET_KEY?: string;
    RATE_LIMIT_SALT?: string;
  }
}

export type RateLimitBindingName =
  | 'PAPER_START_LIMITER'
  | 'GUEST_GRADE_LIMITER'
  | 'QUESTION_REPORT_LIMITER'
  | 'QUESTION_REPORT_TARGET_LIMITER';

export interface RateLimitPolicy {
  readonly bindingName: RateLimitBindingName;
  readonly prefix: string;
  readonly limit: number;
  readonly periodSec: 10 | 60;
}

export const RATE_LIMIT_POLICIES = {
  paperStart: {
    bindingName: 'PAPER_START_LIMITER',
    prefix: 'paper-start',
    limit: 20,
    periodSec: 60,
  },
  guestGrade: {
    bindingName: 'GUEST_GRADE_LIMITER',
    prefix: 'guest-grade',
    limit: 15,
    periodSec: 60,
  },
  questionReport: {
    bindingName: 'QUESTION_REPORT_LIMITER',
    prefix: 'question-report',
    limit: 5,
    periodSec: 60,
  },
  questionReportTarget: {
    bindingName: 'QUESTION_REPORT_TARGET_LIMITER',
    prefix: 'question-report-target',
    limit: 2,
    periodSec: 60,
  },
} as const satisfies Record<string, RateLimitPolicy>;

const MAX_IN_MEMORY_KEYS = 10_000;
const inMemoryBuckets = new Map<string, number[]>();
const inMemoryHistogramQuotas = new Map<string, number>();

const GUEST_HISTOGRAM_DAILY_LIMIT = 1;
const HISTOGRAM_QUOTA_TTL_MS = 36 * 60 * 60 * 1000;

function readCloudflareEnv(): CloudflareEnv | undefined {
  try {
    return getCloudflareContext().env;
  } catch {
    return undefined;
  }
}

function getRateLimitSalt(): string {
  const cfSalt = readCloudflareEnv()?.RATE_LIMIT_SALT?.trim();
  if (cfSalt) return cfSalt;
  const envSalt = process.env.RATE_LIMIT_SALT?.trim();
  if (envSalt) return envSalt;
  return 'openmocktest:rate-limit:v1';
}

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  return 'local';
}

/**
 * Hash a client identifier with a server-side salt so raw IP addresses are
 * never persisted in PostgreSQL or external stores.
 */
export function hashClientKey(clientIp: string): string {
  return createHash('sha256')
    .update(`${getRateLimitSalt()}:${clientIp}`)
    .digest('hex')
    .slice(0, 32);
}

function checkInMemoryWindow(
  key: string,
  limit: number,
  periodSec: number,
  nowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const windowMs = periodSec * 1000;
  const cutoff = nowMs - windowMs;
  const existing = inMemoryBuckets.get(key);
  const recent = existing ? existing.filter((ts) => ts > cutoff) : [];

  if (recent.length >= limit) {
    inMemoryBuckets.set(key, recent);
    const oldest = recent[0] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    return { allowed: false, retryAfterSec };
  }

  recent.push(nowMs);
  if (!inMemoryBuckets.has(key) && inMemoryBuckets.size >= MAX_IN_MEMORY_KEYS) {
    const firstKey = inMemoryBuckets.keys().next().value;
    if (firstKey !== undefined) inMemoryBuckets.delete(firstKey);
  }
  inMemoryBuckets.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}

export type RateLimitCheckResult =
  | { ok: true; clientKeyHash: string }
  | { ok: false; response: Response };

export async function enforceRateLimit(
  request: Request,
  policy: RateLimitPolicy,
  options?: { suffix?: string; nowMs?: number },
): Promise<RateLimitCheckResult> {
  const clientIp = getClientIp(request);
  const clientKeyHash = hashClientKey(clientIp);
  const key = options?.suffix
    ? `${policy.prefix}:${clientKeyHash}:${options.suffix}`
    : `${policy.prefix}:${clientKeyHash}`;

  const binding = readCloudflareEnv()?.[policy.bindingName];
  if (binding) {
    try {
      const outcome = await binding.limit({ key });
      if (!outcome.success) {
        return {
          ok: false,
          response: fail(
            429,
            'RATE_LIMITED',
            'Too many requests. Please wait a moment and try again.',
            { ...NO_STORE_HEADERS, 'Retry-After': String(policy.periodSec) },
          ),
        };
      }
      return { ok: true, clientKeyHash };
    } catch {
      // Fall through to in-memory limiter if the edge binding is temporarily unavailable.
    }
  }

  const nowMs = options?.nowMs ?? Date.now();
  const local = checkInMemoryWindow(key, policy.limit, policy.periodSec, nowMs);
  if (!local.allowed) {
    return {
      ok: false,
      response: fail(
        429,
        'RATE_LIMITED',
        'Too many requests. Please wait a moment and try again.',
        { ...NO_STORE_HEADERS, 'Retry-After': String(local.retryAfterSec) },
      ),
    };
  }

  return { ok: true, clientKeyHash };
}

/**
 * Per-IP (hashed), per-test daily quota for guest score_histogram mutations.
 * Returns true if this caller may still bump score_histogram today for this test.
 */
export function consumeGuestHistogramQuota(
  clientKeyHash: string,
  testSlug: string,
  now = new Date(),
): boolean {
  const nowMs = now.getTime();
  const day = istDateString(now);
  const key = `hist:${day}:${clientKeyHash}:${testSlug}`;

  const currentCount = inMemoryHistogramQuotas.get(key) ?? 0;
  if (currentCount >= GUEST_HISTOGRAM_DAILY_LIMIT) {
    return false;
  }

  if (!inMemoryHistogramQuotas.has(key) && inMemoryHistogramQuotas.size >= MAX_IN_MEMORY_KEYS) {
    const firstKey = inMemoryHistogramQuotas.keys().next().value;
    if (firstKey !== undefined) inMemoryHistogramQuotas.delete(firstKey);
  }
  inMemoryHistogramQuotas.set(key, currentCount + 1);

  // Opportunistically purge stale day keys if map grows.
  if (inMemoryHistogramQuotas.size > 256) {
    const minDay = istDateString(new Date(nowMs - HISTOGRAM_QUOTA_TTL_MS));
    for (const candidate of inMemoryHistogramQuotas.keys()) {
      const candidateDay = candidate.slice(5, 15);
      if (candidateDay < minDay) inMemoryHistogramQuotas.delete(candidate);
    }
  }

  return true;
}

/** Reset in-memory rate-limit and quota state (for unit tests). */
export function resetRateLimitStateForTests(): void {
  inMemoryBuckets.clear();
  inMemoryHistogramQuotas.clear();
}
