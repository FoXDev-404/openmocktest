import 'server-only';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client';
import { exams, mockTests, paperStarts, paperVersions } from '@/db/schema';
import { projectPaper, type GradingPaper, type PaperSectionRow, type PaperTestRow } from './papers';

export const PAPER_STARTS_PRUNE_BATCH = 16;

export async function pruneExpiredPaperStarts(
  db: Pick<DbClient, 'execute'>,
  batchLimit = PAPER_STARTS_PRUNE_BATCH,
): Promise<number> {
  const safeLimit = Math.max(1, Math.min(500, Math.trunc(batchLimit)));
  const [row] = await db.execute<{ pruned: number }>(
    sql`select public.prune_expired_paper_starts(${safeLimit}::integer) as pruned`,
  );
  return Number(row?.pruned ?? 0);
}

export type PaperSnapshot = GradingPaper & {
  metadata: Omit<PaperTestRow, 'startsAt'> & { startsAt: string | null };
  sections: PaperSectionRow[];
  editorManaged: boolean;
};

function publicPaper(snapshot: PaperSnapshot) {
  const { metadata, sections, questions } = snapshot;
  return projectPaper({
    ...metadata,
    startsAt: metadata.startsAt ? new Date(metadata.startsAt) : null,
  }, sections, questions);
}

const fields = { versionId: paperVersions.id, snapshot: paperVersions.snapshot };

async function findStart(db: DbClient, slug: string, uid: string) {
  const [row] = await db.select(fields).from(paperStarts)
    .innerJoin(paperVersions, eq(paperStarts.versionId, paperVersions.id))
    .where(eq(paperStarts.clientAttemptUid, uid));
  return row?.snapshot.testSlug === slug ? row : null;
}

// A random server-issued attempt UID pins the version. The browser cannot
// choose an old key by supplying a revision number or a version ID.
export async function openPaper(db: DbClient, slug: string, resumeUid?: string) {
  if (resumeUid) {
    const row = await findStart(db, slug, resumeUid);
    return row ? { clientAttemptUid: resumeUid, paper: publicPaper(row.snapshot) } : null;
  }
  return db.transaction(async tx => {
    const [row] = await tx.select(fields).from(paperVersions)
      .innerJoin(mockTests, eq(mockTests.id, paperVersions.testId))
      .innerJoin(exams, eq(exams.id, mockTests.examId))
      .where(and(eq(mockTests.slug, slug), eq(mockTests.isPublished, true), eq(exams.isActive, true)))
      .orderBy(desc(paperVersions.revision)).limit(1);
    if (!row || row.snapshot.testSlug !== slug) return null;
    await pruneExpiredPaperStarts(tx);
    const [start] = await tx.insert(paperStarts).values({ versionId: row.versionId })
      .returning({ clientAttemptUid: paperStarts.clientAttemptUid });
    if (!start) throw new Error('Paper start failed');
    return { ...start, paper: publicPaper(row.snapshot) };
  });
}

function gradingVersion(row: { versionId: string; snapshot: PaperSnapshot }) {
  const { test, sections } = publicPaper(row.snapshot);
  return { ...row.snapshot, versionId: row.versionId, summary: { test, sections } };
}

export async function attemptPaper(db: DbClient, slug: string, uid: string) {
  const row = await findStart(db, slug, uid);
  return row ? gradingVersion(row) : null;
}

export async function reportPaper(db: DbClient, testId: string, versionId: string) {
  const [row] = await db.select(fields).from(paperVersions)
    .where(and(eq(paperVersions.id, versionId), eq(paperVersions.testId, testId)));
  return row ? gradingVersion(row) : null;
}
