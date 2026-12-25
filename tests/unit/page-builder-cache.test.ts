import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DbClient } from '@/db/client';
import { initialLayout, type Layout, type PageCard } from '@/lib/page-builder';

const {
  hasDatabaseConfigMock,
  withDbMock,
  readPublicKvJsonMock,
  writePublicKvJsonMock,
  deletePublicKvKeyMock,
} = vi.hoisted(() => ({
  hasDatabaseConfigMock: vi.fn<() => boolean>(() => true),
  withDbMock: vi.fn(),
  readPublicKvJsonMock: vi.fn(),
  writePublicKvJsonMock: vi.fn(),
  deletePublicKvKeyMock: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/db', () => ({ hasDatabaseConfig: hasDatabaseConfigMock }));
vi.mock('@/server/http', () => ({ withDb: withDbMock }));
vi.mock('@/server/kv', () => ({
  readPublicKvJson: readPublicKvJsonMock,
  writePublicKvJson: writePublicKvJsonMock,
  deletePublicKvKey: deletePublicKvKeyMock,
}));

import { publishedLayout, recordPage } from '@/server/page-builder';

function createDbReturning(row: { content: { kind: 'page'; layout: Layout } } | undefined) {
  const limit = vi.fn().mockResolvedValue(row ? [row] : []);
  const orderBy = vi.fn(() => ({ limit }));
  const where = vi.fn(() => ({ orderBy }));
  const from = vi.fn(() => ({ where }));
  const select = vi.fn(() => ({ from }));
  return { select } as unknown as DbClient;
}

function createRecordTx(options: {
  role?: string;
  current?: {
    id: string;
    targetId: string;
    sequence: number;
    authorId: string;
    action: 'save' | 'submit' | 'return' | 'approve' | 'publish' | 'direct';
    content: { kind: 'page'; layout: Layout };
  };
  insertedId?: string;
}) {
  const makeSelect = () => {
    let selectCount = 0;
    return vi.fn(() => {
      selectCount += 1;
      if (selectCount === 1) {
        return {
          from: () => ({
            innerJoin: () => ({
              where: () => ({
                for: vi.fn().mockResolvedValue(options.role ? [{ role: options.role }] : []),
              }),
            }),
          }),
        };
      }
      return {
        from: () => ({
          where: () => ({
            orderBy: () => ({
              limit: vi.fn().mockResolvedValue(options.current ? [options.current] : []),
            }),
          }),
        }),
      };
    });
  };
  const execute = vi.fn().mockResolvedValue([]);
  const insert = vi.fn(() => ({
    values: vi.fn(() => ({
      returning: vi.fn().mockResolvedValue([{ id: options.insertedId ?? randomUUID() }]),
    })),
  }));
  const tx = { select: makeSelect(), execute, insert };
  return {
    select: makeSelect(),
    transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  } as unknown as DbClient;
}

const dashboardCard: PageCard = {
  type: 'card',
  id: randomUUID(),
  destination: 'dailyQuiz',
  centered: false,
  tone: 'blue',
  en: { title: 'Daily Practice', body: 'Solve 10 questions', button: 'Start' },
  hi: { title: 'दैनिक अभ्यास', body: '10 प्रश्न हल करें', button: 'शुरू करें' },
};

describe('publishedLayout KV caching', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hasDatabaseConfigMock.mockReturnValue(true);
    readPublicKvJsonMock.mockResolvedValue(null);
    writePublicKvJsonMock.mockResolvedValue(undefined);
    deletePublicKvKeyMock.mockResolvedValue(undefined);
  });

  it('serves a warm validated layout from KV without calling withDb', async () => {
    const custom: Layout = {
      ...initialLayout('dashboard'),
      studentStyle: { compact: true, accent: true },
      blocks: [dashboardCard, ...initialLayout('dashboard').blocks],
    };
    readPublicKvJsonMock.mockResolvedValueOnce({ kind: 'layout', layout: custom });

    const result = await publishedLayout('dashboard');

    expect(result).toEqual(custom);
    expect(readPublicKvJsonMock).toHaveBeenCalledWith('page-layout:v1:dashboard');
    expect(withDbMock).not.toHaveBeenCalled();
    expect(writePublicKvJsonMock).not.toHaveBeenCalled();
  });

  it('serves the cached default sentinel without calling withDb', async () => {
    readPublicKvJsonMock.mockResolvedValueOnce({ kind: 'default' });

    const result = await publishedLayout('report');

    expect(result).toEqual(initialLayout('report'));
    expect(readPublicKvJsonMock).toHaveBeenCalledWith('page-layout:v1:report');
    expect(withDbMock).not.toHaveBeenCalled();
    expect(writePublicKvJsonMock).not.toHaveBeenCalled();
  });

  it('falls back to Postgres on KV miss and populates KV with a bounded TTL', async () => {
    const published: Layout = {
      ...initialLayout('dashboard'),
      studentStyle: { compact: true, accent: false },
    };
    const fakeDb = createDbReturning({ content: { kind: 'page', layout: published } });
    withDbMock.mockImplementationOnce(async (fn: (db: DbClient) => Promise<unknown>) => fn(fakeDb));

    const result = await publishedLayout('dashboard');

    expect(result).toEqual(published);
    expect(withDbMock).toHaveBeenCalledTimes(1);
    expect(writePublicKvJsonMock).toHaveBeenCalledWith(
      'page-layout:v1:dashboard',
      { kind: 'layout', layout: published },
      3600,
    );
  });

  it('caches a default sentinel on KV miss when no published event exists', async () => {
    const fakeDb = createDbReturning(undefined);
    withDbMock.mockImplementationOnce(async (fn: (db: DbClient) => Promise<unknown>) => fn(fakeDb));

    const result = await publishedLayout('profileSettings');

    expect(result).toEqual(initialLayout('profileSettings'));
    expect(withDbMock).toHaveBeenCalledTimes(1);
    expect(writePublicKvJsonMock).toHaveBeenCalledWith(
      'page-layout:v1:profileSettings',
      { kind: 'default' },
      3600,
    );
  });

  it.each([
    ['malformed object', { invalid: true }],
    ['wrong page layout', { kind: 'layout', layout: initialLayout('home') }],
    [
      'incomplete layout',
      {
        kind: 'layout',
        layout: {
          ...initialLayout('dashboard'),
          blocks: [
            { ...dashboardCard, en: { ...dashboardCard.en, title: '   ' } },
            ...initialLayout('dashboard').blocks,
          ],
        },
      },
    ],
  ])('falls back to Postgres when cached payload is %s', async (_label, badPayload) => {
    readPublicKvJsonMock.mockResolvedValueOnce(badPayload);
    const published: Layout = {
      ...initialLayout('dashboard'),
      studentStyle: { compact: false, accent: true },
    };
    const fakeDb = createDbReturning({ content: { kind: 'page', layout: published } });
    withDbMock.mockImplementationOnce(async (fn: (db: DbClient) => Promise<unknown>) => fn(fakeDb));

    const result = await publishedLayout('dashboard');

    expect(result).toEqual(published);
    expect(withDbMock).toHaveBeenCalledTimes(1);
    expect(writePublicKvJsonMock).toHaveBeenCalledWith(
      'page-layout:v1:dashboard',
      { kind: 'layout', layout: published },
      3600,
    );
  });

  it('bypasses KV reads and writes when a db override is provided', async () => {
    const published: Layout = {
      ...initialLayout('dashboard'),
      studentStyle: { compact: true, accent: true },
    };
    const override = createDbReturning({ content: { kind: 'page', layout: published } });
    withDbMock.mockImplementationOnce(async (fn: (db: DbClient) => Promise<unknown>, dbOverride?: DbClient) =>
      fn(dbOverride!),
    );

    const result = await publishedLayout('dashboard', override);

    expect(result).toEqual(published);
    expect(readPublicKvJsonMock).not.toHaveBeenCalled();
    expect(writePublicKvJsonMock).not.toHaveBeenCalled();
  });
});

describe('recordPage publish-time KV invalidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deletePublicKvKeyMock.mockResolvedValue(undefined);
  });

  it('invalidates the affected page KV key after a publish transaction commits', async () => {
    const callOrder: string[] = [];
    const expectedId = randomUUID();
    const publishedLayoutValue: Layout = {
      ...initialLayout('dashboard'),
      studentStyle: { compact: true, accent: true },
    };
    const fakeDb = createRecordTx({
      role: 'admin',
      current: {
        id: expectedId,
        targetId: randomUUID(),
        sequence: 3,
        authorId: randomUUID(),
        action: 'approve',
        content: { kind: 'page', layout: publishedLayoutValue },
      },
    });
    withDbMock.mockImplementationOnce(async (fn: (db: DbClient) => Promise<unknown>) => {
      const res = await fn(fakeDb);
      callOrder.push('tx-committed');
      return res;
    });
    deletePublicKvKeyMock.mockImplementationOnce(async () => {
      callOrder.push('kv-deleted');
    });

    const status = await recordPage(randomUUID(), {
      page: 'dashboard',
      action: 'publish',
      expected: expectedId,
    });

    expect(status).toBe('saved');
    expect(deletePublicKvKeyMock).toHaveBeenCalledWith('page-layout:v1:dashboard');
    expect(callOrder).toEqual(['tx-committed', 'kv-deleted']);
  });

  it('does not invalidate KV on non-publish actions', async () => {
    const fakeDb = createRecordTx({ role: 'content_editor' });
    withDbMock.mockImplementationOnce(async (fn: (db: DbClient) => Promise<unknown>) => fn(fakeDb));

    const status = await recordPage(randomUUID(), {
      page: 'dashboard',
      action: 'save',
      expected: null,
      layout: initialLayout('dashboard'),
    });

    expect(status).toBe('saved');
    expect(deletePublicKvKeyMock).not.toHaveBeenCalled();
  });

  it('bypasses KV invalidation when a db override is provided', async () => {
    const expectedId = randomUUID();
    const override = createRecordTx({
      role: 'admin',
      current: {
        id: expectedId,
        targetId: randomUUID(),
        sequence: 3,
        authorId: randomUUID(),
        action: 'approve',
        content: { kind: 'page', layout: initialLayout('dashboard') },
      },
    });
    withDbMock.mockImplementationOnce(async (fn: (db: DbClient) => Promise<unknown>, dbOverride?: DbClient) =>
      fn(dbOverride!),
    );

    const status = await recordPage(
      randomUUID(),
      { page: 'dashboard', action: 'publish', expected: expectedId },
      override,
    );

    expect(status).toBe('saved');
    expect(deletePublicKvKeyMock).not.toHaveBeenCalled();
  });
});
