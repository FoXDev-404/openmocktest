import { reportInput } from '@/lib/question-report';
import { fail, ok, parseBody, PRIVATE_NO_STORE_HEADERS } from '@/server/http';
import { submitReport } from '@/server/question-reports';

export async function POST(request: Request) {
  const headers = PRIVATE_NO_STORE_HEADERS;
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    return fail(415, 'JSON_REQUIRED', 'Expected JSON.', headers);
  }
  const parsed = await parseBody(request, reportInput, headers);
  if (!parsed.ok) return parsed.response;
  try {
    await submitReport(parsed.data);
    return ok({ received: true }, { status: 202, headers });
  } catch {
    return fail(503, 'REPORT_UNAVAILABLE', 'Could not receive this report.', headers);
  }
}
