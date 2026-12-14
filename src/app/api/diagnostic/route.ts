import { z } from 'zod';
import { parseBody, ok, PRIVATE_NO_STORE_HEADERS } from '@/server/http';
import { gradeAttempt } from '@/lib/grading';
const keys = [
  [
    0,
    'The Acworth Committee (1920–21) recommended separating the Railway Budget from the General Budget; separation took effect in 1924 and they were merged back in 2017.',
    'एकवर्थ समिति (1920–21) ने रेल बजट को आम बजट से अलग करने की सिफारिश की थी; यह 1924 में लागू हुआ और 2017 में पुनः आम बजट में मिलाया गया।',
  ],
  [
    1,
    'Station Master and Traffic Assistant candidates shortlisted after CBT 2 take the Computer Based Aptitude Test (CBAT).',
    'सीबीटी 2 के बाद स्टेशन मास्टर और ट्रैफिक असिस्टेंट पद के लिए शॉर्टलिस्ट उम्मीदवारों को कंप्यूटर आधारित अभिरुचि परीक्षण (CBAT) देना होता है।',
  ],
  [
    2,
    'Total distance = 400 m, Speed = 400/20 = 20 m/s = 20 × 18/5 = 72 km/h.',
    'कुल दूरी = 400 मीटर, गति = 400/20 = 20 मी/से = 20 × 18/5 = 72 किमी/घंटा।',
  ],
  [
    1,
    'x² + 1/x² = (x + 1/x)² - 2 = 36 - 2 = 34.',
    'x² + 1/x² = (x + 1/x)² - 2 = 36 - 2 = 34।',
  ],
  [
    2,
    'Each letter shifts forward by +1 (M→N, E→F, T→U, A→B, L→M), giving NFUBM.',
    'प्रत्येक अक्षर +1 आगे बढ़ता है (M→N, E→F, T→U, A→B, L→M), जिससे NFUBM बनता है।',
  ],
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
      review: keys.map(([answer, explanation, explanationHi], i) =>
        answers[i] === null ? null : { answer, explanation, explanationHi },
      ),
    },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}
