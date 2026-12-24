import { attemptPayloadSchema, gradeGuestAttempt } from '@/server/attempts';
import { fail, NO_STORE_HEADERS, ok, parseBody } from '@/server/http';
import {
  consumeGuestHistogramQuota,
  enforceRateLimit,
  RATE_LIMIT_POLICIES,
} from '@/server/rate-limit';

export async function POST(request: Request) {
  const rate = await enforceRateLimit(request, RATE_LIMIT_POLICIES.guestGrade);
  if (!rate.ok) return rate.response;

  const parsed = await parseBody(request, attemptPayloadSchema, NO_STORE_HEADERS);
  if (!parsed.ok) return parsed.response;

  const allowHistogramBump = consumeGuestHistogramQuota(
    rate.clientKeyHash,
    parsed.data.testSlug,
  );
  const result = await gradeGuestAttempt(parsed.data, undefined, {
    clientKeyHash: rate.clientKeyHash,
    allowHistogramBump,
  });
  if (!result.ok) {
    return fail(result.status, result.code, result.message, NO_STORE_HEADERS);
  }
  return ok(result.data, { headers: NO_STORE_HEADERS });
}
