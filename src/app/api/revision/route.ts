import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { exams, mockTests, mockTestQuestions, questions } from '@/db/schema';
import { gradeAttempt } from '@/lib/grading';
import { datasetSlug } from '@/lib/validators/dataset';
import { fail, ok, parseBody, PRIVATE_NO_STORE_HEADERS as headers, withDb } from '@/server/http';

const schema = z.strictObject({
  testSlug: datasetSlug,
  id: z.uuid(),
  selected: z.literal([0, 1, 2, 3]).optional(),
});

export async function POST(request: Request) {
  const parsed = await parseBody(request, schema, headers);
  if (!parsed.ok) return parsed.response;
  const { testSlug, id, selected } = parsed.data;
  try {
    const [row] = await withDb(db => db.select({
      textEn: questions.textEn, textHi: questions.textHi,
      optionsEn: questions.optionsEn, optionsHi: questions.optionsHi,
      passageEn: questions.passageEn, passageHi: questions.passageHi,
      imageUrl: questions.imageUrl,
      titleEn: mockTests.titleEn, titleHi: mockTests.titleHi,
      correctIndex: questions.correctIndex,
      explanationEn: questions.explanationEn, explanationHi: questions.explanationHi,
    }).from(mockTestQuestions)
      .innerJoin(questions, eq(questions.id, mockTestQuestions.questionId))
      .innerJoin(mockTests, eq(mockTests.id, mockTestQuestions.testId))
      .innerJoin(exams, eq(exams.id, mockTests.examId))
      .where(and(eq(questions.id, id), eq(mockTests.slug, testSlug),
        eq(questions.status, 'published'), eq(mockTests.isPublished, true), eq(exams.isActive, true)))
      .limit(1));
    if (!row) return fail(404, 'QUESTION_NOT_FOUND', 'Question unavailable.', headers);
    const { correctIndex, explanationEn, explanationHi, ...prompt } = row;
    if (selected === undefined) return ok({ prompt }, { headers });
    // Untimed recall is independent of the original exam and its histogram.
    const grade = gradeAttempt({
      questions: [{ id, chapterId: null, section: 'revision', partDVariant: null, correct_index: correctIndex }],
      responses: { [id]: { sel: selected } }, chapters: [], marks: { correct: 1, wrong: 0 },
    });
    return ok({ prompt, answer: { correct: grade.correct === 1, correctIndex, explanationEn, explanationHi } }, { headers });
  } catch {
    return fail(503, 'REVISION_UNAVAILABLE', 'Please retry shortly.', headers);
  }
}
