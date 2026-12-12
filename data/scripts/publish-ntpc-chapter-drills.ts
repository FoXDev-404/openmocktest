import { loadEnvConfig } from '@next/env';
import { sql } from 'drizzle-orm';
import { createDb } from '../../src/db/client';

// A chapter drill holds references to reviewed shift questions. Keep existing
// drills intact on repeat runs so saved attempts retain their question order.
const candidates = sql`
  with source_questions as (
    select distinct on (q.id)
      t.exam_id, t.language, q.id as question_id, m.section_id,
      c.slug as chapter_slug, c.name_en, c.name_hi, q.source_date, q.external_id
    from mock_tests t
    join exams e on e.id = t.exam_id
    join mock_test_questions m on m.test_id = t.id
    join questions q on q.id = m.question_id
    join chapters c on c.id = q.chapter_id
    where e.slug = 'rrb-ntpc' and e.is_active and t.kind = 'pyq_shift'
      and t.is_published and q.status = 'published'
      and ((t.language = 'en' and q.text_en is not null)
        or (t.language = 'hi' and q.text_hi is not null))
    order by q.id, t.slug
  ), ranked as (
    select *, row_number() over (
      partition by exam_id, chapter_slug, language
      order by source_date desc nulls last, external_id
    ) as position
    from source_questions
  ), drills as (
    select exam_id, language, chapter_slug, name_en, name_hi, count(*)::int as total,
      'chapter-' || chapter_slug || '-' || language as set_slug
    from ranked where position <= 20
    group by exam_id, language, chapter_slug, name_en, name_hi
  )`;

async function main() {
  loadEnvConfig(process.cwd());
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  const db = createDb(databaseUrl);
  try {
    if (!process.argv.includes('--apply')) {
      const [summary] = await db.execute(sql`${candidates}
        select count(*)::int as drills, coalesce(sum(total), 0)::int as question_links from drills`);
      console.info('Chapter drill preview (no writes):', summary);
      return;
    }

    // One statement publishes the test and inserts all its question links.
    const [summary] = await db.execute(sql`${candidates}, inserted as (
      insert into mock_tests (
        exam_id, slug, set_slug, kind, language, title_en, title_hi,
        duration_sec, total_questions, total_marks, marks_correct, marks_wrong,
        is_published, published_at
      )
      select exam_id, 'rrb-ntpc-' || set_slug, set_slug, 'pyq_chapter', language,
        name_en, name_hi, total * 54, total, total, 1, 0.3333333333, true, now()
      from drills
      on conflict do nothing
      returning id, exam_id, set_slug
    ), linked as (
      insert into mock_test_questions (test_id, question_id, section_id, position)
      select i.id, q.question_id, q.section_id, q.position
      from inserted i join ranked q on q.exam_id = i.exam_id
        and i.set_slug = 'chapter-' || q.chapter_slug || '-' || q.language
      where q.position <= 20
      returning 1
    )
    select (select count(*)::int from inserted) as drills,
      (select count(*)::int from linked) as question_links`);
    console.info('Published NTPC chapter drills:', summary);
  } finally {
    await db.$client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
