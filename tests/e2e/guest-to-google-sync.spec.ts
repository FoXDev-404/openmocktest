import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import { and, eq, sql } from 'drizzle-orm';
import { createDb, type DbClient } from '../../src/db/client';
import {
  chapters,
  examSections,
  exams,
  mockTestQuestions,
  mockTests,
  questions,
  scoreHistogram,
  testAttempts,
  userChapterStats,
} from '../../src/db/schema';
import { API_ROUTES, resultPath } from '../../src/config/routes';
import type { GradeResponse } from '../../src/types/domain';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
if (existsSync('.env')) process.loadEnvFile('.env');

const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();
const testSupabaseUrl = process.env.TEST_SUPABASE_URL?.trim();
const testSupabaseAnonKey = process.env.TEST_SUPABASE_ANON_KEY?.trim();
const testSupabaseServiceRoleKey = process.env.TEST_SUPABASE_SERVICE_ROLE_KEY?.trim();

const hasTestEnv = Boolean(
  testDatabaseUrl && testSupabaseUrl && testSupabaseAnonKey && testSupabaseServiceRoleKey,
);

const ISOLATED_PORT = 3011;
const ISOLATED_ORIGIN = `http://127.0.0.1:${ISOLATED_PORT}`;
const ISOLATED_DIST_DIR = '.next-e2e-sync';

type CapturedCookie = {
  name: string;
  value: string;
  options?: { path?: string; httpOnly?: boolean };
};

function stopServerProcess(proc: ChildProcess | null): void {
  if (!proc || proc.pid === undefined) return;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      proc.kill('SIGTERM');
    }
  } catch {
    // Process already exited.
  }
}

async function waitForServerReady(
  url: string,
  proc: ChildProcess,
  stderrLines: string[],
  timeoutMs = 90_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(
        `Isolated Next server exited early (code ${proc.exitCode}):\n${stderrLines.join('')}`,
      );
    }
    try {
      const response = await fetch(url);
      if (response.status === 200) return;
    } catch {
      // Server still booting.
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`Timed out waiting for isolated Next server at ${url}`);
}

function removeIsolatedDistDir(distDirPath: string): void {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      rmSync(distDirPath, { recursive: true, force: true });
      return;
    } catch {
      // Allow Windows file handles a brief moment to release after taskkill.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150);
    }
  }
}

test.describe('guest-to-google sync against isolated test Supabase + Postgres', () => {
  test.skip(
    !hasTestEnv,
    'Requires TEST_DATABASE_URL, TEST_SUPABASE_URL, TEST_SUPABASE_ANON_KEY, and TEST_SUPABASE_SERVICE_ROLE_KEY.',
  );

  test('syncs omt:unsynced once on authenticated result load and never duplicates on reload', async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(120_000);

    if (!testDatabaseUrl || !testSupabaseUrl || !testSupabaseAnonKey || !testSupabaseServiceRoleKey) {
      throw new Error('Test Supabase and Postgres environment variables are required.');
    }

    expect(testSupabaseUrl).not.toBe(process.env.NEXT_PUBLIC_SUPABASE_URL);
    expect(testDatabaseUrl).not.toBe(process.env.DATABASE_URL);
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
      expect(new URL(testSupabaseUrl).hostname).not.toBe(
        new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname,
      );
    }

    const suffix = randomUUID().replaceAll('-', '').slice(0, 8);
    const examSlug = `e2e-sync-${suffix}`;
    const setSlug = `set-${suffix}`;
    const testSlug = `${examSlug}-${setSlug}`;
    const chapterSlug = `e2e-sync-ch-${suffix}`;
    const distDirPath = path.resolve(process.cwd(), ISOLATED_DIST_DIR);
    const tsconfigPath = path.resolve(process.cwd(), 'tsconfig.json');
    const tsconfigSnapshot = readFileSync(tsconfigPath);

    let db: DbClient | null = null;
    let serverProc: ChildProcess | null = null;
    let testUserId: string | null = null;
    let seededExamId: string | null = null;
    let seededSectionId: string | null = null;
    let seededChapterId: string | null = null;
    let seededTestId: string | null = null;
    let q1Id = '';
    let q2Id = '';

    const admin = createClient(testSupabaseUrl, testSupabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    try {
      removeIsolatedDistDir(distDirPath);
      db = createDb(testDatabaseUrl);

      const [exam] = await db
        .insert(exams)
        .values({
          slug: examSlug,
          nameEn: 'E2E Sync Exam',
          nameHi: 'ई2ई सिंक परीक्षा',
          groupName: 'SSC',
          defaultDurationSec: 600,
          defaultMarksCorrect: '2.00',
          defaultMarksWrong: '0.25',
          isActive: true,
          sortOrder: 999,
        })
        .returning({ id: exams.id });
      if (!exam) throw new Error('Failed to seed exam.');
      seededExamId = exam.id;

      const [section] = await db
        .insert(examSections)
        .values({
          examId: exam.id,
          code: 'A',
          subjectKey: 'reasoning',
          nameEn: 'Part A',
          nameHi: 'भाग A',
          topicsEn: 'Analogy',
          topicsHi: 'सादृश्यता',
          sortOrder: 0,
          questionCount: 2,
        })
        .returning({ id: examSections.id });
      if (!section) throw new Error('Failed to seed section.');
      seededSectionId = section.id;

      const [chapter] = await db
        .insert(chapters)
        .values({
          slug: chapterSlug,
          subjectKey: 'reasoning',
          nameEn: 'Sync Analogy',
          nameHi: 'सिंक सादृश्यता',
          sortOrder: 999,
        })
        .returning({ id: chapters.id });
      if (!chapter) throw new Error('Failed to seed chapter.');
      seededChapterId = chapter.id;

      const [paper] = await db
        .insert(mockTests)
        .values({
          examId: exam.id,
          slug: testSlug,
          setSlug,
          titleEn: 'E2E Sync Set',
          titleHi: 'ई2ई सिंक सेट',
          kind: 'full',
          durationSec: 600,
          totalQuestions: 2,
          totalMarks: '4.00',
          marksCorrect: '2.00',
          marksWrong: '0.25',
          isPublished: true,
          publishedAt: new Date(),
        })
        .returning({ id: mockTests.id });
      if (!paper) throw new Error('Failed to seed mock test.');
      seededTestId = paper.id;

      const insertedQs = await db
        .insert(questions)
        .values([
          {
            externalId: `e2e-sync-q1-${suffix}`,
            chapterId: seededChapterId,
            textEn: 'Sync Question 1',
            textHi: 'सिंक प्रश्न 1',
            optionsEn: ['Opt A', 'Opt B', 'Opt C', 'Opt D'],
            optionsHi: ['विकल्प A', 'विकल्प B', 'विकल्प C', 'विकल्प D'],
            correctIndex: 0,
            status: 'published',
          },
          {
            externalId: `e2e-sync-q2-${suffix}`,
            chapterId: seededChapterId,
            textEn: 'Sync Question 2',
            textHi: 'सिंक प्रश्न 2',
            optionsEn: ['Opt A', 'Opt B', 'Opt C', 'Opt D'],
            optionsHi: ['विकल्प A', 'विकल्प B', 'विकल्प C', 'विकल्प D'],
            correctIndex: 2,
            status: 'published',
          },
        ])
        .returning({ id: questions.id, externalId: questions.externalId });

      const firstQ = insertedQs.find((q) => q.externalId === `e2e-sync-q1-${suffix}`);
      const secondQ = insertedQs.find((q) => q.externalId === `e2e-sync-q2-${suffix}`);
      if (!firstQ || !secondQ) throw new Error('Failed to seed questions.');
      q1Id = firstQ.id;
      q2Id = secondQ.id;

      await db.insert(mockTestQuestions).values([
        { testId: seededTestId, questionId: q1Id, sectionId: seededSectionId, position: 1 },
        { testId: seededTestId, questionId: q2Id, sectionId: seededSectionId, position: 2 },
      ]);

      await db.execute(sql`select public.capture_paper_versions(true)`);

      // Spawn isolated Next.js dev server wired strictly to TEST_SUPABASE_* and TEST_DATABASE_URL
      const nextBin = path.resolve(process.cwd(), 'node_modules/next/dist/bin/next');
      const childEnv: NodeJS.ProcessEnv = {
        ...process.env,
        PORT: String(ISOLATED_PORT),
        NEXT_DIST_DIR: ISOLATED_DIST_DIR,
        NEXT_PUBLIC_SITE_URL: ISOLATED_ORIGIN,
        NEXT_PUBLIC_SUPABASE_URL: testSupabaseUrl,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: testSupabaseAnonKey,
        SUPABASE_SERVICE_ROLE_KEY: testSupabaseServiceRoleKey,
        DATABASE_URL: testDatabaseUrl,
      };
      delete childEnv.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE;

      const stderrLines: string[] = [];
      serverProc = spawn(
        process.execPath,
        [nextBin, 'dev', '-p', String(ISOLATED_PORT), '-H', '127.0.0.1'],
        {
          cwd: process.cwd(),
          env: childEnv,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      );
      serverProc.stderr?.on('data', (chunk: Buffer) => {
        stderrLines.push(chunk.toString('utf8'));
      });

      await waitForServerReady(
        `${ISOLATED_ORIGIN}${API_ROUTES.mockPaper(testSlug)}`,
        serverProc,
        stderrLines,
      );

      // Create confirmed test user via Supabase Admin API
      const email = `e2e-sync-${suffix}@example.test`;
      const password = `SyncTest!${suffix}Aa1`;
      const { data: userCreated, error: userCreateError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: 'E2E Sync Student' },
      });
      if (userCreateError || !userCreated.user) {
        throw new Error(
          `Failed to create test Supabase user: ${userCreateError?.message ?? 'unknown error'}`,
        );
      }
      testUserId = userCreated.user.id;

      // Grade a guest attempt against the isolated server
      const responses = {
        [q1Id]: { sel: 0 as const, t: 11, m: false },
        [q2Id]: { sel: 1 as const, t: 9, m: false },
      };
      const startRes = await request.post(ISOLATED_ORIGIN + API_ROUTES.mockPaper(testSlug), { data: {} });
      expect(startRes.status()).toBe(200);
      const { data: { clientAttemptUid } } = await startRes.json() as { data: { clientAttemptUid: string } };
      const gradeRes = await request.post(`${ISOLATED_ORIGIN}${API_ROUTES.attemptsGrade}`, {
        data: {
          testSlug,
          lang: 'en',
          partD: null,
          responses,
          timeTakenSec: 20,
          clientAttemptUid,
        },
      });
      expect(gradeRes.status()).toBe(200);
      const gradeBody = (await gradeRes.json()) as { ok: boolean; data: GradeResponse };
      expect(gradeBody.ok).toBe(true);
      expect(gradeBody.data.score).toBe(1.75);

      // Seed localStorage on 127.0.0.1:3011 as an unauthenticated guest
      const submittedAt = new Date().toISOString();
      const unsyncedPayload = {
        testSlug,
        lang: 'en' as const,
        partD: null,
        responses,
        timeTakenSec: 20,
        clientAttemptUid,
        submittedAt,
      };
      const targetResultUrl = `${ISOLATED_ORIGIN}${resultPath(testSlug)}`;
      await page.goto(targetResultUrl);
      await page.evaluate(
        ({ slug, graded, attempt }) => {
          window.localStorage.setItem(
            `omt:result:${slug}`,
            JSON.stringify({ ...graded, savedAt: attempt.submittedAt }),
          );
          window.localStorage.setItem('omt:unsynced', JSON.stringify(attempt));
        },
        {
          slug: testSlug,
          graded: gradeBody.data,
          attempt: unsyncedPayload,
        },
      );

      // Verify zero DB attempt rows before signing in
      expect(
        await db.select().from(testAttempts).where(eq(testAttempts.userId, testUserId)),
      ).toHaveLength(0);

      // Sign in via signInWithPassword and apply real Supabase SSR cookie(s) to 127.0.0.1:3011
      const capturedCookies: CapturedCookie[] = [];
      let resolveCookieWrite: (() => void) | null = null;
      const cookieWritePromise = new Promise<void>((resolve) => {
        resolveCookieWrite = resolve;
      });

      const ssrClient = createServerClient(testSupabaseUrl, testSupabaseAnonKey, {
        cookies: {
          getAll: () => [],
          setAll: (cookies) => {
            capturedCookies.push(...cookies);
            if (cookies.length > 0) resolveCookieWrite?.();
          },
        },
      });

      const { error: signInError } = await ssrClient.auth.signInWithPassword({ email, password });
      expect(signInError).toBeNull();
      await Promise.race([
        cookieWritePromise,
        new Promise((resolve) => setTimeout(resolve, 1000)),
      ]);
      expect(capturedCookies.length).toBeGreaterThan(0);

      await context.addCookies(
        capturedCookies.map((cookie) => ({
          url: ISOLATED_ORIGIN,
          name: cookie.name,
          value: cookie.value,
          httpOnly: Boolean(cookie.options?.httpOnly),
          sameSite: 'Lax' as const,
        })),
      );

      // Track POST /api/attempts/sync calls
      const syncStatuses: number[] = [];
      page.on('response', (res) => {
        if (res.url().includes(API_ROUTES.attemptsSync) && res.request().method() === 'POST') {
          syncStatuses.push(res.status());
        }
      });

      const firstSyncResponsePromise = page.waitForResponse(
        (res) => res.url().includes(API_ROUTES.attemptsSync) && res.request().method() === 'POST',
      );

      await page.goto(targetResultUrl);
      const firstSyncRes = await firstSyncResponsePromise;
      expect(firstSyncRes.status()).toBe(200);
      const syncJson = (await firstSyncRes.json()) as {
        ok: boolean;
        data?: { synced: boolean; attemptId: string };
      };
      expect(syncJson).toMatchObject({ ok: true, data: { synced: true } });

      await expect(page.locator('#kpi-score-val')).toHaveText('1.75');
      await expect
        .poll(() => page.evaluate(() => window.localStorage.getItem('omt:unsynced')))
        .toBeNull();

      const rowsAfterFirstLoad = await db
        .select()
        .from(testAttempts)
        .where(and(eq(testAttempts.userId, testUserId), eq(testAttempts.testId, seededTestId)));
      expect(rowsAfterFirstLoad).toHaveLength(1);
      expect(rowsAfterFirstLoad[0]?.clientAttemptUid).toBe(clientAttemptUid);

      const statsAfterSync = await db
        .select()
        .from(userChapterStats)
        .where(eq(userChapterStats.userId, testUserId));
      expect(statsAfterSync).toHaveLength(1);
      expect(statsAfterSync[0]).toMatchObject({
        attempted: 2,
        correct: 1,
        wrong: 1,
        unattempted: 0,
      });

      // Reload /result/<slug>/ and verify no duplicate sync or duplicate DB row occurs
      await page.reload();
      await expect(page.locator('#kpi-score-val')).toHaveText('1.75');
      await expect(page.locator('#chapterwise-tbody tr')).toHaveCount(1);
      await page.waitForTimeout(500);

      expect(syncStatuses).toEqual([200]);
      const rowsAfterReload = await db
        .select()
        .from(testAttempts)
        .where(and(eq(testAttempts.userId, testUserId), eq(testAttempts.testId, seededTestId)));
      expect(rowsAfterReload).toHaveLength(1);

      // Replay POST /api/attempts/sync from the authenticated page with the exact same payload
      const repeatSync = await page.evaluate(
        async ({ syncUrl, attempt }) => {
          const response = await fetch(syncUrl, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify(attempt),
          });
          return {
            status: response.status,
            body: (await response.json()) as {
              ok: boolean;
              data?: { synced: boolean; attemptId: string };
            },
          };
        },
        { syncUrl: API_ROUTES.attemptsSync, attempt: unsyncedPayload },
      );
      expect(repeatSync.status).toBe(200);
      expect(repeatSync.body).toMatchObject({
        ok: true,
        data: { synced: false, attemptId: rowsAfterFirstLoad[0]?.id },
      });

      const rowsAfterReplay = await db
        .select()
        .from(testAttempts)
        .where(and(eq(testAttempts.userId, testUserId), eq(testAttempts.testId, seededTestId)));
      expect(rowsAfterReplay).toHaveLength(1);
    } finally {
      stopServerProcess(serverProc);
      removeIsolatedDistDir(distDirPath);
      writeFileSync(tsconfigPath, tsconfigSnapshot);

      if (db) {
        try {
          if (testUserId) {
            await db.delete(testAttempts).where(eq(testAttempts.userId, testUserId));
            await db.delete(userChapterStats).where(eq(userChapterStats.userId, testUserId));
          }
          if (seededTestId) {
            await db.delete(testAttempts).where(eq(testAttempts.testId, seededTestId));
            await db.delete(scoreHistogram).where(eq(scoreHistogram.testId, seededTestId));
            await db.delete(mockTestQuestions).where(eq(mockTestQuestions.testId, seededTestId));
            // Keep the parent of the immutable test snapshot in the isolated test DB.
            await db.update(mockTests).set({ isPublished: false }).where(eq(mockTests.id, seededTestId));
          }
          if (q1Id || q2Id) {
            for (const qId of [q1Id, q2Id].filter(Boolean)) {
              await db.delete(questions).where(eq(questions.id, qId));
            }
          }
          if (seededChapterId) {
            await db.delete(chapters).where(eq(chapters.id, seededChapterId));
          }
          if (seededSectionId) {
            await db.delete(examSections).where(eq(examSections.id, seededSectionId));
          }
          if (seededExamId) {
            await db.update(exams).set({ isActive: false }).where(eq(exams.id, seededExamId));
          }
        } finally {
          await db.$client.end();
        }
      }

      if (testUserId) {
        await admin.auth.admin.deleteUser(testUserId).catch(() => undefined);
      }
    }
  });
});
