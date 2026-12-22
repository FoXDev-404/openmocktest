import { sql } from 'drizzle-orm';
import type { DbClient } from './client';

// The paper snapshot guard cannot see edits to standalone or unpublished questions.
export async function protectBankQuestions(tx: Pick<DbClient, 'execute'>, ids: string[]) {
  if (!ids.length) return;
  const [conflict] = await tx.execute(sql`
    select content#>>'{question,external_id}' as external from catalog_events
    where content->>'kind' = 'question' and content#>>'{question,external_id}' in ${ids} limit 1
  `);
  if (conflict) throw new Error('Question Bank conflict: ' + conflict.external);
}

// Reimporting an unchanged snapshot could otherwise silently republish a withdrawn paper.
export async function protectManagedPapers(tx: Pick<DbClient, 'execute'>, slugs: string[]) {
  if (!slugs.length) return;
  const [conflict] = await tx.execute(sql`
    select content->>'slug' as slug from catalog_events
    where content->>'kind' = 'paper' and action in ('publish', 'direct')
      and content->>'slug' in ${slugs} limit 1
  `);
  if (conflict) throw new Error('Paper Builder conflict: ' + conflict.slug);
}
