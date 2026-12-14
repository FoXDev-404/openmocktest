import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => ({
  hasDatabaseConfig: vi.fn(),
  withDb: vi.fn(),
}));

vi.mock('@/db', () => ({
  hasDatabaseConfig: mocks.hasDatabaseConfig,
  getDb: vi.fn(),
}));

vi.mock('@/server/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/http')>();
  return {
    ...actual,
    withDb: mocks.withDb,
  };
});

import { loadDailyQuiz } from '@/server/daily-quiz';

describe('loadDailyQuiz Hyperdrive & database config guard (C1)', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    mocks.hasDatabaseConfig.mockReset();
    mocks.withDb.mockReset();
    delete process.env.DATABASE_URL;
  });

  afterEach(() => {
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it('returns null when neither Hyperdrive nor DATABASE_URL is configured', async () => {
    mocks.hasDatabaseConfig.mockReturnValue(false);

    const result = await loadDailyQuiz(new Date('2026-12-14T10:00:00.000Z'));

    expect(result).toBeNull();
    expect(mocks.hasDatabaseConfig).toHaveBeenCalledTimes(1);
    expect(mocks.withDb).not.toHaveBeenCalled();
  });

  it('loads today’s quiz via Hyperdrive even when process.env.DATABASE_URL is absent', async () => {
    mocks.hasDatabaseConfig.mockReturnValue(true);
    const questionIds = ['q-1', 'q-2', 'q-3'];
    const questionRows = questionIds.map((id, idx) => ({
      id,
      textEn: `Question ${idx + 1}`,
      textHi: `प्रश्न ${idx + 1}`,
      optionsEn: ['A', 'B', 'C', 'D'],
      optionsHi: ['अ', 'ब', 'स', 'द'],
      passageEn: null,
      passageHi: null,
      imageUrl: null,
      chapterNameEn: 'Number System',
      chapterNameHi: 'संख्या पद्धति',
      subjectKey: 'maths' as const,
    }));

    const mockDb = {
      select: vi
        .fn()
        .mockImplementationOnce(() => ({
          from: () => ({
            where: async () => [{ quizDate: '2026-12-14', questionIds }],
          }),
        }))
        .mockImplementationOnce(() => ({
          from: () => ({
            leftJoin: () => ({
              where: async () => questionRows,
            }),
          }),
        })),
    };

    mocks.withDb.mockImplementation(async (run: (db: typeof mockDb) => Promise<unknown>) =>
      run(mockDb),
    );

    const result = await loadDailyQuiz(new Date('2026-12-14T10:00:00.000Z'));

    expect(mocks.hasDatabaseConfig).toHaveBeenCalledTimes(1);
    expect(mocks.withDb).toHaveBeenCalledTimes(1);
    expect(result).not.toBeNull();
    expect(result?.quizDate).toBe('2026-12-14');
    expect(result?.questions.map((q) => q.id)).toEqual(questionIds);
  });
});
