import 'server-only';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import { z } from 'zod';
import type { DbClient } from '@/db/client';
import { mockTests, profiles, staffMembers, studentChanges, testAttempts } from '@/db/schema';
import { withDb } from './http';
import { verifiedGoogle } from './staff';

const lang = z.enum(['en', 'hi']);
const command = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('list'), query: z.string().trim().max(254), page: z.int().min(0).max(1000000) }),
  z.strictObject({ mode: z.literal('view'), id: z.uuid() }),
  z.strictObject({
    mode: z.literal('save'), id: z.uuid(),
    previousName: z.string().max(4096).nullable(), previousLang: lang,
    name: z.string().trim().min(1).max(80).nullable(), lang,
  }),
]);

const fields = { id: profiles.id, name: profiles.displayName, lang: profiles.preferredLang, joined: profiles.createdAt };
const size = 10;
export async function studentAccounts(actor: string, input: unknown, override?: DbClient) {
  const parsed = command.safeParse(input);
  if (!parsed.success) return { mode: 'error' } as const;
  const action = parsed.data;
  return withDb(db => db.transaction(async tx => {
    const [viewer] = await tx.select({ role: staffMembers.role }).from(staffMembers)
      .innerJoin(authUsers, eq(authUsers.id, staffMembers.userId))
      .where(and(eq(staffMembers.userId, actor), inArray(staffMembers.role, ['admin', 'super_admin']), verifiedGoogle))
      .for('share', { of: staffMembers });
    if (!viewer || (action.mode === 'save' && viewer.role !== 'super_admin')) return { mode: 'error' } as const;

    if (action.mode === 'list') {
      const rows = await tx.select(fields).from(profiles)
        .innerJoin(authUsers, eq(authUsers.id, profiles.id))
        .leftJoin(staffMembers, eq(staffMembers.userId, profiles.id))
        .where(and(isNull(staffMembers.userId), action.query ? sql`(
          strpos(lower(${profiles.displayName}), lower(${action.query})) > 0
          or lower(${authUsers.email}) = lower(${action.query}))` : undefined))
        .orderBy(desc(profiles.createdAt), profiles.id).limit(size + 1).offset(action.page * size);
      return { mode: 'list', rows: rows.slice(0, size), more: rows.length > size } as const;
    }

    // Lock before checking membership so a concurrent promotion cannot slip into an edit.
    const [student] = await tx.select({ ...fields, email: authUsers.email, target: profiles.targetExamSlug })
      .from(profiles).innerJoin(authUsers, eq(authUsers.id, profiles.id))
      .where(eq(profiles.id, action.id)).for(action.mode === 'save' ? 'update' : 'share', { of: profiles });
    if (!student) return { mode: 'error' } as const;
    const [staff] = await tx.select({ id: staffMembers.userId }).from(staffMembers).where(eq(staffMembers.userId, action.id));
    if (staff) return { mode: 'error' } as const;

    if (action.mode === 'save') {
      if (student.name !== action.previousName || student.lang !== action.previousLang) return { mode: 'stale' } as const;
      if (student.name && !action.name) return { mode: 'error' } as const;
      const nameChanged = student.name !== action.name;
      const languageChanged = student.lang !== action.lang;
      if (!nameChanged && !languageChanged) return { mode: 'unchanged' } as const;
      await tx.update(profiles).set({ displayName: action.name, preferredLang: action.lang }).where(eq(profiles.id, student.id));
      await tx.insert(studentChanges).values({ studentId: student.id, actorId: actor, nameChanged, languageChanged });
      student.name = action.name;
      student.lang = action.lang;
    }
    const attempts = await tx.select({
      en: mockTests.titleEn, hi: mockTests.titleHi, score: testAttempts.score, at: testAttempts.submittedAt,
    }).from(testAttempts).innerJoin(mockTests, eq(mockTests.id, testAttempts.testId))
      .where(eq(testAttempts.userId, student.id)).orderBy(desc(testAttempts.submittedAt), testAttempts.id).limit(10);
    const changes = await tx.select({
      by: authUsers.email, at: studentChanges.createdAt, name: studentChanges.nameChanged, lang: studentChanges.languageChanged,
    }).from(studentChanges).leftJoin(authUsers, eq(authUsers.id, studentChanges.actorId))
      .where(eq(studentChanges.studentId, student.id)).orderBy(desc(studentChanges.createdAt), studentChanges.id).limit(10);
    return { mode: 'view', student, attempts, changes, editable: viewer.role === 'super_admin' } as const;
  }), override);
}
export type AccountResult = Awaited<ReturnType<typeof studentAccounts>>;
