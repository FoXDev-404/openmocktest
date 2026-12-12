import { z } from 'zod';
import { parseBody, ok, PRIVATE_NO_STORE_HEADERS } from '@/server/http';
import { gradeAttempt } from '@/lib/grading';
const keys = [
  [
    0,
    'The Acworth Committee (1920–21) recommended separating the Railway Budget in 1924, it was merged back in 2017.',
  ],
  [
    1,
    'Station Master and Traffic Assistant candidates shortlisted after CBT 2 take the Computer Based Aptitude Test.',
  ],
  [2, 'Total distance = 400 m, Speed = 400/20 = 20 m/s = 20 × 18/5 = 72 km/h.'],
  [1, 'x² + 1/x² = (x + 1/x)² - 2 = 36 - 2 = 34.'],
  [2, 'Each term follows (2n + 1): 63 × 2 + 1 = 127.'],
] as const;
const schema = z.strictObject({ answers: z.array(z.int().min(0).max(3).nullable()).length(keys.length) });
export async function POST(request: Request) {
  const parsed = await parseBody(request, schema, PRIVATE_NO_STORE_HEADERS);
  if (!parsed.ok) return parsed.response;
  const { answers } = parsed.data;
  const { score, accuracy, correct, wrong } = gradeAttempt({
    questions: keys.map(([correct_index], i) => ({
      id: String(i),
      correct_index,
      chapterId: null,
      section: 'NTPC',
      partDVariant: null,
    })),
    responses: Object.fromEntries(answers.map((sel, i) => [i, { sel }])),
    marks: { correct: 1, wrong: 1 / 3 },
    chapters: [],
  });
  return ok(
    {
      score,
      accuracy,
      correct,
      wrong,
      review: keys.map(([answer, explanation], i) => (answers[i] === null ? null : { answer, explanation })),
    },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}
