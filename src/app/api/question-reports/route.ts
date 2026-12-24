import { reportSubmissionInput, reportTargetKey } from '@/lib/question-report';
import { fail, ok, parseBody, PRIVATE_NO_STORE_HEADERS } from '@/server/http';
import { submitReport } from '@/server/question-reports';
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_POLICIES,
} from '@/server/rate-limit';
import { verifyTurnstileToken } from '@/server/turnstile';

export async function POST(request: Request) {
  const rate = await enforceRateLimit(request, RATE_LIMIT_POLICIES.questionReport);
  if (!rate.ok) return rate.response;

  const headers = PRIVATE_NO_STORE_HEADERS;
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    return fail(415, 'JSON_REQUIRED', 'Expected JSON.', headers);
  }
  const parsed = await parseBody(request, reportSubmissionInput, headers);
  if (!parsed.ok) return parsed.response;

  const targetRate = await enforceRateLimit(
    request,
    RATE_LIMIT_POLICIES.questionReportTarget,
    { suffix: reportTargetKey(parsed.data) },
  );
  if (!targetRate.ok) return targetRate.response;

  const { turnstileToken, ...report } = parsed.data;
  const challenge = await verifyTurnstileToken(turnstileToken, getClientIp(request));
  if (!challenge.ok) {
    return fail(challenge.status, challenge.code, challenge.message, headers);
  }

  try {
    await submitReport(report);
    return ok({ received: true }, { status: 202, headers });
  } catch {
    return fail(503, 'REPORT_UNAVAILABLE', 'Could not receive this report.', headers);
  }
}
