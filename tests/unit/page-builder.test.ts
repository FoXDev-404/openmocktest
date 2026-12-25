import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DbClient } from '@/db/client';
import { withPageSeo } from '@/lib/page-seo';
import { EXAM_HUBS } from '@/config/exams';
import { hubPage, pageName, profileTabs, complete, initialLayout, layout, pageActions, type Layout, type PageCard } from '@/lib/page-builder';

const { getDbMock, imagesAvailableMock, deletePublicKvKeyMock } = vi.hoisted(() => ({
  getDbMock: vi.fn(),
  imagesAvailableMock: vi.fn<(value: Layout) => Promise<boolean>>(),
  deletePublicKvKeyMock: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/db', () => ({ getDb: getDbMock, hasDatabaseConfig: () => true }));
vi.mock('@/server/page-media', () => ({ imagesAvailable: imagesAvailableMock }));
vi.mock('@/server/kv', () => ({
  readPublicKvJson: vi.fn(),
  writePublicKvJson: vi.fn(),
  deletePublicKvKey: deletePublicKvKeyMock,
}));

import { recordPage } from '@/server/page-builder';

const card: PageCard = {
  type: 'card', id: crypto.randomUUID(), destination: 'dailyQuiz', centered: false, tone: 'blue',
  en: { title: 'Practice', body: '', button: 'Start' }, hi: { title: 'अभ्यास', body: '', button: 'शुरू करें' },
};

describe('page layouts', () => {
  const page = initialLayout('home');
  it('restricts each analysis page to its own required live sections', () => {
    for (const page of ['result', 'report'] as const) {
      const value = initialLayout(page);
      value.blocks.reverse();
      expect(layout.parse(value)).toEqual(value);
      for (const override of [{ blocks: value.blocks.slice(1) }, { blocks: [...value.blocks, card] },
        { blocks: initialLayout(page === 'result' ? 'report' : 'result').blocks },
        { seo: { title: 'Title', description: 'Description' } }, { score: 100 }, { solutions: [] }]) {
        expect(layout.safeParse({ ...value, ...override }).success).toBe(false);
      }
    }
  });
  it('preserves profile tabs and prevents account content or styles leaking into other layouts', () => {
    const settings = initialLayout('profileSettings');
    settings.blocks.reverse();
    const studentStyle = { compact: true, accent: true };
    expect(profileTabs(layout.parse({ ...settings, studentStyle }))).toEqual(['appearance', 'notifications', 'exam-preferences', 'profile']);
    expect(layout.safeParse({ ...initialLayout('dashboard'), studentStyle }).success).toBe(true);
    expect(layout.safeParse({ ...page, studentStyle }).success).toBe(false);
    for (const override of [{ blocks: settings.blocks.slice(1) }, { blocks: [...settings.blocks, card] },
      { blocks: initialLayout('dashboard').blocks }, { studentStyle: { ...studentStyle, role: 'admin' } },
      { seo: { title: 'Title', description: 'Description' } }]) {
      expect(layout.safeParse({ ...settings, ...override }).success).toBe(false);
    }
  });
  it('limits login to the two required panels and approved colors', () => {
    const login = initialLayout('login');
    login.blocks.reverse();
    expect(layout.safeParse({ ...login, loginTheme: 'ocean' }).success).toBe(true);
    for (const override of [{ blocks: login.blocks.slice(1) }, { blocks: [...login.blocks, card] },
      { loginTheme: 'custom' }, { seo: { title: 'Title', description: 'Description' } }]) {
      expect(layout.safeParse({ ...login, ...override }).success).toBe(false);
    }
    expect(layout.safeParse({ ...page, loginTheme: 'ocean' }).success).toBe(false);
  });
  it('isolates configured exam hubs and keeps both built-ins mandatory', () => {
    for (const hub of EXAM_HUBS) {
      const current = initialLayout(hubPage(hub.id));
      expect(layout.parse(current)).toEqual(current);
      expect(layout.safeParse({ ...current, blocks: current.blocks.slice(1) }).success).toBe(false);
      expect(layout.safeParse({ ...current, blocks: page.blocks }).success).toBe(false);
    }
    expect(pageName.safeParse('hub:unknown').success).toBe(false);
    expect(pageName.safeParse('hub:ssc-gd/attempt/').success).toBe(false);
  });
  it('requires a complete bilingual homepage hero and protects private metadata', () => {
    const en = { badge: 'Free', heading: 'Practice', highlight: 'Today', intro: 'Start here', searchButton: 'Find' };
    const hi = { badge: 'मुफ़्त', heading: 'अभ्यास', highlight: 'आज', intro: 'यहाँ शुरू करें', searchButton: 'खोजें' };
    expect(complete(layout.parse({ ...page, hero: { en, hi } }))).toBe(true);
    expect(complete(layout.parse({ ...page, hero: { en, hi: { ...hi, heading: '  ' } } }))).toBe(false);
    expect(layout.safeParse({ ...initialLayout('dailyQuiz'), hero: { en, hi } }).success).toBe(false);
    expect(layout.safeParse({ ...initialLayout('dashboard'), seo: { title: 'Title', description: 'Desc' } }).success).toBe(false);
    expect(layout.safeParse({ ...page, seo: { title: 'Title', description: 'Desc', canonical: '/other/' } }).success).toBe(false);
    expect(complete(layout.parse({ ...page, seo: { title: 'Title', description: '' } }))).toBe(false);
  });
  it('applies reviewed titles and descriptions without changing canonical, robots or images', () => {
    const base = { alternates: { canonical: '/ssc-gd/' }, robots: { index: false, follow: true },
      openGraph: { url: '/ssc-gd/', images: ['/cover.png'] } };
    const seo = { title: 'Reviewed title', description: 'Reviewed description' };
    expect(withPageSeo(base)).toBe(base);
    expect(withPageSeo(base, seo)).toMatchObject({ ...base, title: { absolute: seo.title }, description: seo.description,
      openGraph: { ...base.openGraph, ...seo }, twitter: seo });
  });
  it('preserves built-ins exactly once and isolates dashboard sections', () => {
    expect(layout.parse({ ...page, blocks: [card, ...[...page.blocks].reverse()] }).blocks[0]).toEqual(card);
    for (const blocks of [page.blocks.slice(1), [...page.blocks, ...page.blocks], initialLayout('dashboard').blocks,
      [...page.blocks, card, card], [...page.blocks, { ...card, destination: 'javascript:alert(1)' }],
      [...page.blocks, { ...card, html: '<script>' }]]) {
      expect(layout.safeParse({ ...page, blocks }).success).toBe(false);
    }
  });
  it('requires paired translations and labels only for active buttons', () => {
    const hi = { ...card.hi, button: '' };
    expect(complete({ ...page, blocks: [...page.blocks, { ...card, hi }] })).toBe(false);
    expect(complete({ ...page, blocks: [...page.blocks, { ...card, hi, destination: 'none' }] })).toBe(true);
    expect(complete({ ...page, blocks: [...page.blocks, { ...card, hi: { ...card.hi, body: 'विवरण' } }] })).toBe(false);
  });
  it('requires independent review before publishing', () => {
    const event = { action: 'submit' as const, authorId: 'writer' };
    expect(pageActions('reviewer', 'writer', event)).toEqual([]);
    expect(pageActions('reviewer', 'other', event)).toEqual(['approve','return']);
    expect(pageActions('super_admin', 'owner', event)).not.toContain('publish');
    expect(pageActions('question_manager', 'manager', event)).toEqual([]);
  });
});

type FakeEventRow = {
  id: string;
  targetId: string;
  sequence: number;
  authorId: string;
  action: 'save' | 'submit' | 'return' | 'approve' | 'publish' | 'direct';
  content: { kind: 'page'; layout: Layout };
};

function createFakeDb(options: {
  role?: string;
  preflightCurrent?: FakeEventRow;
  txCurrent?: FakeEventRow;
  events?: string[];
  onTxDuration?: (ms: number) => void;
}) {
  const events = options.events ?? [];
  const makeSelect = (phase: 'preflight' | 'tx', current: FakeEventRow | undefined) => {
    let selectCount = 0;
    return vi.fn(() => {
      selectCount += 1;
      if (selectCount === 1) {
        return {
          from: () => ({
            innerJoin: () => ({
              where: () => ({
                for: vi.fn(async () => {
                  events.push(`${phase}:layoutStaff`);
                  return options.role ? [{ role: options.role }] : [];
                }),
              }),
            }),
          }),
        };
      }
      return {
        from: () => ({
          where: () => ({
            orderBy: () => ({
              limit: vi.fn(async () => {
                events.push(`${phase}:selectCurrent`);
                return current ? [current] : [];
              }),
            }),
          }),
        }),
      };
    });
  };

  const execute = vi.fn(async () => {
    events.push('tx:advisoryLock');
    return [];
  });
  const insert = vi.fn(() => ({
    values: vi.fn(() => {
      events.push('tx:insert');
      const returning = vi.fn(async () => [{ id: randomUUID() }]);
      return Object.assign(Promise.resolve([]), { returning });
    }),
  }));
  const tx = { select: makeSelect('tx', options.txCurrent ?? options.preflightCurrent), execute, insert };
  const transaction = vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => {
    events.push('tx:start');
    const started = performance.now();
    try {
      return await fn(tx);
    } finally {
      options.onTxDuration?.(performance.now() - started);
      events.push('tx:end');
    }
  });
  const end = vi.fn(async () => {
    events.push('db:end');
  });
  const db = {
    select: makeSelect('preflight', options.preflightCurrent),
    transaction,
    $client: { end },
  } as unknown as DbClient;
  return { db, tx, transaction, execute, insert, end };
}

describe('recordPage R2 media preflight and advisory lock ordering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    imagesAvailableMock.mockResolvedValue(true);
    deletePublicKvKeyMock.mockResolvedValue(undefined);
  });

  const customCard: PageCard = {
    ...card,
    id: randomUUID(),
    image: { key: randomUUID(), en: 'Cover', hi: 'कवर' },
  };
  const layoutWithCustomImage: Layout = {
    ...initialLayout('home'),
    blocks: [customCard, ...initialLayout('home').blocks],
  };

  it('finishes imagesAvailable after closing preflight DB and before db.transaction and pg_advisory_xact_lock', async () => {
    const events: string[] = [];
    let txDurationMs = -1;
    const preflightDb = createFakeDb({ role: 'content_editor', events });
    const writeDb = createFakeDb({
      role: 'content_editor',
      events,
      onTxDuration: ms => { txDurationMs = ms; },
    });
    getDbMock.mockReturnValueOnce(preflightDb.db).mockReturnValueOnce(writeDb.db);
    imagesAvailableMock.mockImplementationOnce(async () => {
      events.push('r2:start');
      await new Promise(resolve => setTimeout(resolve, 60));
      events.push('r2:end');
      return true;
    });

    const status = await recordPage(randomUUID(), {
      page: 'home',
      action: 'save',
      expected: null,
      layout: layoutWithCustomImage,
    });

    expect(status).toBe('saved');
    expect(getDbMock).toHaveBeenCalledTimes(2);
    expect(preflightDb.transaction).not.toHaveBeenCalled();
    expect(preflightDb.execute).not.toHaveBeenCalled();
    expect(writeDb.transaction).toHaveBeenCalledTimes(1);
    expect(events).toEqual([
      'preflight:layoutStaff',
      'preflight:selectCurrent',
      'db:end',
      'r2:start',
      'r2:end',
      'tx:start',
      'tx:layoutStaff',
      'tx:advisoryLock',
      'tx:selectCurrent',
      'tx:insert',
      'tx:end',
      'db:end',
    ]);
    expect(events.indexOf('r2:end')).toBeLessThan(events.indexOf('tx:start'));
    expect(events.indexOf('r2:end')).toBeLessThan(events.indexOf('tx:advisoryLock'));
    expect(txDurationMs).toBeGreaterThanOrEqual(0);
    expect(txDurationMs).toBeLessThan(30);
  });

  it('runs preflight and R2 checks before locking on publish when current layout has custom images', async () => {
    const events: string[] = [];
    const expectedId = randomUUID();
    const current: FakeEventRow = {
      id: expectedId,
      targetId: randomUUID(),
      sequence: 3,
      authorId: randomUUID(),
      action: 'approve',
      content: { kind: 'page', layout: layoutWithCustomImage },
    };
    const preflightDb = createFakeDb({ role: 'admin', preflightCurrent: current, events });
    const writeDb = createFakeDb({ role: 'admin', txCurrent: current, events });
    getDbMock.mockReturnValueOnce(preflightDb.db).mockReturnValueOnce(writeDb.db);
    imagesAvailableMock.mockImplementationOnce(async () => {
      events.push('r2:checked');
      return true;
    });

    const status = await recordPage(randomUUID(), {
      page: 'home',
      action: 'publish',
      expected: expectedId,
    });

    expect(status).toBe('saved');
    expect(imagesAvailableMock).toHaveBeenCalledWith(layoutWithCustomImage);
    expect(events.indexOf('r2:checked')).toBeLessThan(events.indexOf('tx:start'));
    expect(events.indexOf('r2:checked')).toBeLessThan(events.indexOf('tx:advisoryLock'));
    expect(deletePublicKvKeyMock).toHaveBeenCalledWith('page-layout:v1:home');
  });

  it('preserves error precedence (invalid, forbidden, conflict, mediaMissing) without leaking R2 traffic or locks', async () => {
    // 1. invalid command payload
    expect(await recordPage(randomUUID(), { page: 'home', action: 'bogus' })).toBe('invalid');
    expect(getDbMock).not.toHaveBeenCalled();
    expect(imagesAvailableMock).not.toHaveBeenCalled();

    // 2. forbidden actor (no role / question_manager)
    const forbiddenDb = createFakeDb({ role: 'question_manager' });
    getDbMock.mockReturnValueOnce(forbiddenDb.db);
    expect(await recordPage(randomUUID(), {
      page: 'home',
      action: 'save',
      expected: null,
      layout: layoutWithCustomImage,
    })).toBe('forbidden');
    expect(imagesAvailableMock).not.toHaveBeenCalled();
    expect(forbiddenDb.transaction).not.toHaveBeenCalled();

    // 3. conflict on stale expected revision
    const conflictDb = createFakeDb({
      role: 'content_editor',
      preflightCurrent: {
        id: randomUUID(),
        targetId: randomUUID(),
        sequence: 1,
        authorId: randomUUID(),
        action: 'save',
        content: { kind: 'page', layout: initialLayout('home') },
      },
    });
    getDbMock.mockReturnValueOnce(conflictDb.db);
    expect(await recordPage(randomUUID(), {
      page: 'home',
      action: 'save',
      expected: null,
      layout: layoutWithCustomImage,
    })).toBe('conflict');
    expect(imagesAvailableMock).not.toHaveBeenCalled();
    expect(conflictDb.transaction).not.toHaveBeenCalled();

    // 4. forbidden action for role/state
    const expectedId = randomUUID();
    const wrongRoleDb = createFakeDb({
      role: 'admin',
      preflightCurrent: {
        id: expectedId,
        targetId: randomUUID(),
        sequence: 1,
        authorId: randomUUID(),
        action: 'submit',
        content: { kind: 'page', layout: layoutWithCustomImage },
      },
    });
    getDbMock.mockReturnValueOnce(wrongRoleDb.db);
    expect(await recordPage(randomUUID(), {
      page: 'home',
      action: 'publish',
      expected: expectedId,
    })).toBe('forbidden');
    expect(imagesAvailableMock).not.toHaveBeenCalled();
    expect(wrongRoleDb.transaction).not.toHaveBeenCalled();

    // 5. invalid layout (wrong page) fails before R2 check
    const wrongPageDb = createFakeDb({ role: 'content_editor' });
    getDbMock.mockReturnValueOnce(wrongPageDb.db);
    expect(await recordPage(randomUUID(), {
      page: 'dailyQuiz',
      action: 'save',
      expected: null,
      layout: layoutWithCustomImage,
    })).toBe('invalid');
    expect(imagesAvailableMock).not.toHaveBeenCalled();
    expect(wrongPageDb.transaction).not.toHaveBeenCalled();

    // 6. mediaMissing when R2 head returns false (never opens write tx or acquires lock)
    const missingMediaDb = createFakeDb({ role: 'content_editor' });
    getDbMock.mockReturnValueOnce(missingMediaDb.db);
    imagesAvailableMock.mockResolvedValueOnce(false);
    expect(await recordPage(randomUUID(), {
      page: 'home',
      action: 'save',
      expected: null,
      layout: layoutWithCustomImage,
    })).toBe('mediaMissing');
    expect(imagesAvailableMock).toHaveBeenCalledTimes(1);
    expect(missingMediaDb.transaction).not.toHaveBeenCalled();
    expect(getDbMock).toHaveBeenCalledTimes(5);
  });

  it('returns conflict without inserting when current.id changes between preflight and locked transaction', async () => {
    const expectedId = randomUUID();
    const prefCurrent: FakeEventRow = {
      id: expectedId,
      targetId: randomUUID(),
      sequence: 2,
      authorId: randomUUID(),
      action: 'save',
      content: { kind: 'page', layout: layoutWithCustomImage },
    };
    const racedCurrent: FakeEventRow = {
      ...prefCurrent,
      id: randomUUID(),
      sequence: 3,
    };
    const preflightDb = createFakeDb({ role: 'content_editor', preflightCurrent: prefCurrent });
    const writeDb = createFakeDb({ role: 'content_editor', txCurrent: racedCurrent });
    getDbMock.mockReturnValueOnce(preflightDb.db).mockReturnValueOnce(writeDb.db);

    const status = await recordPage(randomUUID(), {
      page: 'home',
      action: 'submit',
      expected: expectedId,
    });

    expect(status).toBe('conflict');
    expect(imagesAvailableMock).toHaveBeenCalledTimes(1);
    expect(writeDb.transaction).toHaveBeenCalledTimes(1);
    expect(writeDb.execute).toHaveBeenCalledTimes(1);
    expect(writeDb.insert).not.toHaveBeenCalled();
  });

  it('skips preflight on return and on save without custom images, and reuses connection for non-save without custom images', async () => {
    // save with site image skips preflight and R2
    const siteLayout: Layout = {
      ...initialLayout('home'),
      blocks: [{ ...card, id: randomUUID(), image: { key: 'site', en: 'Site', hi: 'साइट' } }, ...initialLayout('home').blocks],
    };
    const saveEvents: string[] = [];
    const saveDb = createFakeDb({ role: 'content_editor', events: saveEvents });
    getDbMock.mockReturnValueOnce(saveDb.db);
    expect(await recordPage(randomUUID(), {
      page: 'home',
      action: 'save',
      expected: null,
      layout: siteLayout,
    })).toBe('saved');
    expect(saveEvents.filter(e => e.startsWith('preflight:'))).toEqual([]);
    expect(imagesAvailableMock).not.toHaveBeenCalled();

    // return skips preflight and R2 even when current layout has custom images
    const expectedId = randomUUID();
    const returnEvents: string[] = [];
    const returnDb = createFakeDb({
      role: 'reviewer',
      txCurrent: {
        id: expectedId,
        targetId: randomUUID(),
        sequence: 2,
        authorId: randomUUID(),
        action: 'submit',
        content: { kind: 'page', layout: layoutWithCustomImage },
      },
      events: returnEvents,
    });
    getDbMock.mockReturnValueOnce(returnDb.db);
    expect(await recordPage(randomUUID(), {
      page: 'home',
      action: 'return',
      expected: expectedId,
      reason: 'Fix wording',
    })).toBe('saved');
    expect(returnEvents.filter(e => e.startsWith('preflight:'))).toEqual([]);
    expect(imagesAvailableMock).not.toHaveBeenCalled();

    // submit without custom images commits in the same withDb connection
    const submitExpectedId = randomUUID();
    const submitDb = createFakeDb({
      role: 'content_editor',
      preflightCurrent: {
        id: submitExpectedId,
        targetId: randomUUID(),
        sequence: 1,
        authorId: randomUUID(),
        action: 'save',
        content: { kind: 'page', layout: siteLayout },
      },
    });
    getDbMock.mockReturnValueOnce(submitDb.db);
    expect(await recordPage(randomUUID(), {
      page: 'home',
      action: 'submit',
      expected: submitExpectedId,
    })).toBe('saved');
    expect(getDbMock).toHaveBeenCalledTimes(3);
    expect(submitDb.transaction).toHaveBeenCalledTimes(1);
    expect(imagesAvailableMock).not.toHaveBeenCalled();
  });
});
