import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { createDb } from '@/db/client';
import { catalogBuilds, catalogEvents, staffMembers } from '@/db/schema';
import { initialLayout, type PageCard } from '@/lib/page-builder';
import { pageWorkspace, publishedLayout, recordPage } from '@/server/page-builder';
import { recordCatalogAction } from '@/server/catalog-admin';
import { ensureAttemptSchema } from '../support/attempt-schema';

vi.mock('server-only', () => ({}));
const url = process.env.TEST_DATABASE_URL;

it.skipIf(!url)('keeps layouts private through review and queues only static releases', async () => {
  if (!url) throw new Error('Missing test DB');
  const db = createDb(url);
  const done = new Error('rollback layout test');
  const writer = randomUUID(), reviewer = randomUUID(), admin = randomUUID(), manager = randomUUID();
  const card: PageCard = { type: 'card', id: randomUUID(), destination: 'none', centered: true, tone: 'navy',
    en: { title: 'Practice', body: '', button: '' }, hi: { title: 'अभ्यास', body: '', button: '' } };
  try {
    await ensureAttemptSchema(db);
    await expect(db.transaction(async tx => {
      const scoped = Object.assign(tx, { $client: db.$client });
      for (const id of [writer, reviewer, admin, manager]) {
        await tx.execute(sql`insert into auth.users(id, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
          values (${id}, '{}', '{"provider":"google"}', now())`);
      }
      await tx.insert(staffMembers).values([{ userId: writer, role: 'content_editor' }, { userId: reviewer, role: 'reviewer' },
        { userId: admin, role: 'admin' }, { userId: manager, role: 'question_manager' }]);
      for (const page of ['home','dashboard','result','report','profileSettings','login','dailyQuiz','typingTool','hub:ssc-cgl','hub:ssc-gd','hub:ssc-chsl'] as const) {
        const previous = await publishedLayout(page, scoped);
        const value = initialLayout(page);
        const sectionsOnly = page === 'profileSettings' || page === 'result' || page === 'report';
        if (page === 'dashboard' || sectionsOnly) value.studentStyle = { compact: true, accent: true };
        if (sectionsOnly) {
          value.blocks.reverse();
        } else if (page === 'login') {
          value.blocks.reverse();
          value.loginTheme = 'ocean';
        } else {
          if (page !== 'dashboard') value.seo = { title: page, description: 'Description ' + page };
          value.blocks.unshift(card);
        }
        const latest = async () => (await pageWorkspace(writer, page, scoped))?.history[0];
        const command = async (user: string, action: string, extra = {}) => recordPage(user, {
          action, page, expected: (await latest())?.id ?? null, ...extra,
        }, scoped);
        expect(await pageWorkspace(manager, page, scoped)).toBeNull();
        if (page === 'hub:ssc-gd') {
          expect(previous).toEqual(initialLayout(page));
          expect(await command(writer, 'save', { layout: initialLayout('hub:ssc-cgl') })).toBe('invalid');
        }
        expect(await command(manager, 'save', { layout: value })).toBe('forbidden');
        if (page !== 'login' && !sectionsOnly) {
          const missing = initialLayout(page);
          missing.blocks.unshift({ ...card, image: { key: randomUUID(), en: 'Cover', hi: 'कवर' } });
          expect(await command(writer, 'save', { layout: missing })).toBe('mediaMissing');
          value.blocks[0] = { ...card, image: { key: 'site', en: 'Cover', hi: 'कवर' } };
        }
        expect(await command(writer, 'save', { layout: value })).toBe('saved');
        expect(await recordPage(writer, { page, action: 'submit', expected: null }, scoped)).toBe('conflict');
        expect(await command(writer, 'submit')).toBe('saved');
        expect(await command(admin, 'publish')).toBe('forbidden');
        expect(await command(reviewer, 'return', { reason: 'Check copy' })).toBe('saved');
        expect((await latest())?.reason).toBe('Check copy');
        expect(await command(writer, 'save', { layout: value })).toBe('saved');
        expect(await command(writer, 'submit')).toBe('saved');
        expect(await command(reviewer, 'approve')).toBe('saved');
        expect(await publishedLayout(page, scoped)).toEqual(previous);
        const current = await latest();
        if (!current) throw new Error('Missing layout event');
        const [event] = await tx.select().from(catalogEvents).where(eq(catalogEvents.id, current.id));
        if (!event) throw new Error('Missing review');
        expect((await recordCatalogAction(admin, { id: event.targetId, expected: current.id, baseline: '', action: 'publish' }, scoped)).status).toBe('invalid');
        expect(await command(admin, 'publish')).toBe('saved');
        const release = await latest();
        if (!release) throw new Error('Missing publication');
        expect(await tx.select().from(catalogBuilds).where(eq(catalogBuilds.eventId, release.id))).toHaveLength(page === 'dashboard' || page === 'login' || sectionsOnly ? 0 : 1);
        expect(await command(writer, 'save', { layout: initialLayout(page) })).toBe('saved');
        expect(await publishedLayout(page, scoped)).toEqual(value);
      }
      throw done;
    })).rejects.toBe(done);
  } finally { await db.$client.end(); }
});
