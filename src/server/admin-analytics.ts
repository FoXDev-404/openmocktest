import 'server-only';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import { z } from 'zod';
import type { DbClient } from '@/db/client';
import { staffMembers } from '@/db/schema';
import { analyticsRange, analyticsWindow } from '@/lib/admin-analytics';
import { withDb } from './http';
import { verifiedGoogle } from './staff';

const count = z.int().nonnegative();
const usage = z.object({
  accounts: count, lifetime: count, guests: count, active: count,
  daily: z.array(z.object({ day: z.iso.date(), attempts: count, students: count, registrations: count })),
  exams: z.array(z.object({
    slug: z.string(), en: z.string(), hi: z.string(), attempts: count, students: count, accuracy: z.number(),
  })),
});

export async function readAnalytics(actor: string, input: unknown, override?: DbClient, now = new Date()) {
  const range = analyticsRange.safeParse(input);
  if (!range.success) return null;
  return withDb(async db => {
    const [viewer] = await db.select({ role: staffMembers.role }).from(staffMembers)
      .innerJoin(authUsers, eq(authUsers.id, staffMembers.userId))
      .where(and(eq(staffMembers.userId, actor), inArray(staffMembers.role, ['admin', 'super_admin']), verifiedGoogle));
    if (!viewer) return null;
    const { first, today, asOf, since } = analyticsWindow(range.data, now);
    // One snapshot for totals, per-exam rows and the zero-filled daily series.
    // Guest receipts expire independently and may also have been synced to an account.
    const [row] = await db.execute(sql`
      with students as (
        select p.id, p.created_at from profiles p
        where p.created_at <= ${asOf}::timestamptz
          and not exists (select 1 from staff_members s where s.user_id = p.id)
      ), recent as (
        select a.user_id, a.test_id, a.accuracy,
          (a.submitted_at at time zone 'Asia/Kolkata')::date as day
        from test_attempts a join students s on s.id = a.user_id
        where a.submitted_at >= ${since}::timestamptz and a.submitted_at <= ${asOf}::timestamptz
      ), daily as (
        select day, count(*) as attempts, count(distinct user_id) as students from recent group by day
      ), joined as (
        select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as registrations
        from students where created_at >= ${since}::timestamptz group by 1
      ), calendar as (
        select ${first}::date + i as day from generate_series(0, ${range.data}::int - 1) i
      ), breakdown as (
        select e.slug, e.name_en as en, e.name_hi as hi, count(*) as attempts,
          count(distinct r.user_id) as students, round(avg(r.accuracy), 1) as accuracy
        from recent r join mock_tests t on t.id = r.test_id join exams e on e.id = t.exam_id
        group by e.id
      )
      select jsonb_build_object(
        'accounts', (select count(*) from students),
        'lifetime', (select count(*) from test_attempts a join students s on s.id = a.user_id
                     where a.submitted_at <= ${asOf}::timestamptz),
        'guests', (select count(*) from guest_grade_receipts where received_at > ${asOf}::timestamptz - interval '24 hours'
                   and received_at <= ${asOf}::timestamptz),
        'active', (select count(distinct user_id) from recent),
        'daily', (select jsonb_agg(jsonb_build_object('day', c.day, 'attempts', coalesce(d.attempts,0),
                  'students', coalesce(d.students,0), 'registrations', coalesce(j.registrations,0)) order by c.day)
                  from calendar c left join daily d using(day) left join joined j using(day)),
        'exams', coalesce((select jsonb_agg(b order by attempts desc, slug) from breakdown b), '[]'::jsonb)
      ) as summary
    `);
    const data = usage.parse(row?.summary);
    return { ...data, days: range.data, first, today, asOf,
      attempts: data.daily.reduce((sum, day) => sum + day.attempts, 0),
      registrations: data.daily.reduce((sum, day) => sum + day.registrations, 0) };
  }, override);
}
export type Analytics = NonNullable<Awaited<ReturnType<typeof readAnalytics>>>;
