import 'server-only';

import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { DbClient } from '@/db/client';
import { profiles, questions, userBookmarks, typingPassages, userTypingScores } from '@/db/schema';
import { measureTyping, typingCharacters, TYPING_DURATION, TYPING_DURATIONS } from '@/lib/practice';
import { datasetSlug } from '@/lib/validators/dataset';
import type { ServiceResult } from '@/server/attempts';
import { withDb } from '@/server/http';
import type { BookmarkRecord, TypingScoreRecord, UserProfile } from '@/types/domain';

export const bookmarkUpsertSchema = z.strictObject({
  questionId: z.uuid(),
  note: z.string().trim().max(500).nullable().optional(),
});

export const bookmarkDeleteSchema = z.strictObject({
  questionId: z.uuid(),
});

export const profilePatchSchema = z
  .strictObject({
    display_name: z.string().trim().min(1).max(80).nullable().optional(),
    state: z.string().trim().min(1).max(60).nullable().optional(),
    category: z.enum(['UR', 'OBC', 'EWS', 'SC', 'ST']).nullable().optional(),
    target_exam_slug: datasetSlug.nullable().optional(),
    preferred_lang: z.enum(['en', 'hi']).optional(),
    part_d_choice: z.enum(['hindi', 'english']).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one profile field to update.');

export const typingScoreSchema = z.strictObject({
  passageId: z.uuid(),
  text: z.string().max(2000),
  durationSec: z.literal(TYPING_DURATIONS).optional(),
  elapsedMs: z.int().min(1000),
}).refine((run) => run.elapsedMs <= (run.durationSec ?? TYPING_DURATION) * 1000, {
  path: ['elapsedMs'], message: 'Elapsed time exceeds the selected duration.',
});

export type BookmarkUpsertInput = z.infer<typeof bookmarkUpsertSchema>;
export type ProfilePatchInput = z.infer<typeof profilePatchSchema>;
export type TypingScoreInput = z.infer<typeof typingScoreSchema>;

export async function upsertBookmark(
  userId: string,
  input: BookmarkUpsertInput,
  dbOverride?: DbClient,
): Promise<ServiceResult<BookmarkRecord>> {
  return withDb(async (db) => {
    const [question] = await db
      .select({ id: questions.id })
      .from(questions)
      .where(and(eq(questions.id, input.questionId), eq(questions.status, 'published')));

    if (!question) {
      return {
        ok: false,
        status: 404,
        code: 'QUESTION_NOT_FOUND',
        message: 'Published question not found.',
      };
    }

    const note = input.note ? input.note : null;
    const [saved] = await db
      .insert(userBookmarks)
      .values({ userId, questionId: input.questionId, note })
      .onConflictDoUpdate({
        target: [userBookmarks.userId, userBookmarks.questionId],
        set: { note: input.note === undefined ? sql`${userBookmarks.note}` : note },
      })
      .returning({
        id: userBookmarks.id,
        questionId: userBookmarks.questionId,
        note: userBookmarks.note,
        createdAt: userBookmarks.createdAt,
      });

    if (!saved) {
      return {
        ok: false,
        status: 500,
        code: 'BOOKMARK_SAVE_FAILED',
        message: 'Could not save bookmark.',
      };
    }

    return {
      ok: true,
      data: {
        id: saved.id,
        questionId: saved.questionId,
        note: saved.note,
        createdAt: saved.createdAt.toISOString(),
      },
    };
  }, dbOverride);
}

export async function deleteBookmark(
  userId: string,
  questionId: string,
  dbOverride?: DbClient,
): Promise<{ deleted: boolean; questionId: string }> {
  return withDb(async (db) => {
    const deleted = await db
      .delete(userBookmarks)
      .where(and(eq(userBookmarks.userId, userId), eq(userBookmarks.questionId, questionId)))
      .returning({ id: userBookmarks.id });

    return { deleted: deleted.length > 0, questionId };
  }, dbOverride);
}

export async function updateProfileFields(
  userId: string,
  input: ProfilePatchInput,
  dbOverride?: DbClient,
): Promise<ServiceResult<UserProfile>> {
  const updates: {
    displayName?: string | null;
    state?: string | null;
    category?: UserProfile['category'];
    targetExamSlug?: string | null;
    preferredLang?: UserProfile['preferredLang'];
    partDChoice?: UserProfile['partDChoice'];
  } = {};

  if (input.display_name !== undefined) updates.displayName = input.display_name;
  if (input.state !== undefined) updates.state = input.state;
  if (input.category !== undefined) updates.category = input.category;
  if (input.target_exam_slug !== undefined) updates.targetExamSlug = input.target_exam_slug;
  if (input.preferred_lang !== undefined) updates.preferredLang = input.preferred_lang;
  if (input.part_d_choice !== undefined) updates.partDChoice = input.part_d_choice;

  return withDb(async (db) => {
    const [updated] = await db.update(profiles).set(updates).where(eq(profiles.id, userId)).returning({
      id: profiles.id,
      displayName: profiles.displayName,
      state: profiles.state,
      category: profiles.category,
      targetExamSlug: profiles.targetExamSlug,
      preferredLang: profiles.preferredLang,
      partDChoice: profiles.partDChoice,
      role: profiles.role,
      createdAt: profiles.createdAt,
    });

    if (!updated) {
      return {
        ok: false,
        status: 404,
        code: 'PROFILE_NOT_FOUND',
        message: 'User profile not found.',
      };
    }

    return {
      ok: true,
      data: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
      },
    };
  }, dbOverride);
}

export async function recordTypingScore(
  userId: string,
  input: TypingScoreInput,
  dbOverride?: DbClient,
): Promise<ServiceResult<TypingScoreRecord>> {
  return withDb(async (db) => {
    const [passage] = await db
      .select({ text: typingPassages.text })
      .from(typingPassages)
      .where(eq(typingPassages.id, input.passageId));
    if (!passage)
      return { ok: false, status: 404, code: 'PASSAGE_NOT_FOUND', message: 'Typing passage not found.' };
    const typedLength = typingCharacters(input.text).length;
    const passageLength = typingCharacters(passage.text).length;
    const limit = (input.durationSec ?? TYPING_DURATION) * 1000;
    if (typedLength > passageLength || (typedLength < passageLength && input.elapsedMs !== limit))
      return {
        ok: false,
        status: 400,
        code: 'INVALID_TYPING_LENGTH',
        message: 'Invalid passage length or duration.',
      };
    const { wpm, accuracy } = measureTyping(passage.text, input.text, input.elapsedMs);
    if (wpm > 250)
      return {
        ok: false,
        status: 400,
        code: 'INVALID_TYPING_SPEED',
        message: 'Typing speed exceeds the allowed range.',
      };
    const [saved] = await db
      .insert(userTypingScores)
      .values({
        userId,
        wpm: wpm.toFixed(1),
        accuracy: accuracy.toFixed(2),
        durationSec: Math.ceil(input.elapsedMs / 1000),
      })
      .returning({
        id: userTypingScores.id,
        wpm: userTypingScores.wpm,
        accuracy: userTypingScores.accuracy,
        durationSec: userTypingScores.durationSec,
        createdAt: userTypingScores.createdAt,
      });

    if (!saved) {
      return {
        ok: false,
        status: 500,
        code: 'TYPING_SCORE_SAVE_FAILED',
        message: 'Could not save typing score.',
      };
    }

    return {
      ok: true,
      data: {
        id: saved.id,
        wpm: Number(saved.wpm),
        accuracy: Number(saved.accuracy),
        durationSec: saved.durationSec,
        createdAt: saved.createdAt.toISOString(),
      },
    };
  }, dbOverride);
}
