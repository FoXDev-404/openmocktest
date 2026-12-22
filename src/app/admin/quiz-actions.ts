'use server';

import { requireUser } from '@/server/auth';
import { MAX_BODY_BYTES } from '@/server/http';
import { changeQuiz, quizWorkspace } from '@/server/quiz-calendar';

export async function readQuizCalendar(input: unknown) {
  const auth = await requireUser();
  if (!auth.ok || new TextEncoder().encode(JSON.stringify(input)).length > MAX_BODY_BYTES) return null;
  return quizWorkspace(auth.user.id, input);
}

export async function writeQuizCalendar(input: unknown) {
  const auth = await requireUser();
  if (!auth.ok) return 'forbidden';
  if (new TextEncoder().encode(JSON.stringify(input)).length > MAX_BODY_BYTES) return 'invalid';
  return changeQuiz(auth.user.id, input);
}
