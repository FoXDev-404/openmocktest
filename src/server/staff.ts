import 'server-only';
import { and, count, desc, eq, isNotNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';
import { exams, mockTests, profiles, staffActivity, staffMembers } from '@/db/schema';
import type { ChangeStatus, StaffChange } from '@/lib/staff';
import { withDb } from './http';

export const verifiedGoogle = and(
  isNotNull(authUsers.emailConfirmedAt),
  sql`auth.users.raw_app_meta_data ->> 'provider' = 'google'`,
);

export async function loadStaffPage(userId: string) {
  return withDb(async db => {
    const [viewer] = await db.select({
      role: staffMembers.role, name: profiles.displayName, lang: profiles.preferredLang,
    }).from(staffMembers)
      .innerJoin(profiles, eq(profiles.id, staffMembers.userId))
      .innerJoin(authUsers, eq(authUsers.id, staffMembers.userId))
      .where(and(eq(staffMembers.userId, userId), verifiedGoogle));
    if (!viewer) return null;

    const [catalog = { published: 0, exams: 0 }] = await db.select({
      published: count(), exams: sql<number>`(select count(*)::int from ${exams} where ${exams.isActive})`,
    }).from(mockTests).where(eq(mockTests.isPublished, true));
    if (viewer.role !== 'super_admin') return { viewer, catalog, team: null };

    const members = await db.select({
      id: staffMembers.userId, email: authUsers.email, role: staffMembers.role,
    }).from(staffMembers).innerJoin(authUsers, eq(authUsers.id, staffMembers.userId))
      .orderBy(staffMembers.role, authUsers.email);
    const actor = alias(authUsers, 'actor');
    const target = alias(authUsers, 'target');
    const activity = await db.select({
      id: staffActivity.id, at: staffActivity.createdAt, by: actor.email, email: target.email,
      previous: staffActivity.previousRole, next: staffActivity.nextRole,
    }).from(staffActivity)
      .leftJoin(actor, eq(actor.id, staffActivity.actorId))
      .leftJoin(target, eq(target.id, staffActivity.targetId))
      .orderBy(desc(staffActivity.createdAt)).limit(25);
    return { viewer, catalog, team: { members, activity } };
  });
}

export type StaffPageData = NonNullable<Awaited<ReturnType<typeof loadStaffPage>>>;

export async function changeStaff(actorId: string, change: StaffChange): Promise<ChangeStatus> {
  return withDb(db => db.transaction(async tx => {
    // Lock the owner before checking permissions and serialise competing changes.
    const [owner] = await tx.select({ id: staffMembers.userId }).from(staffMembers)
      .innerJoin(authUsers, eq(authUsers.id, staffMembers.userId))
      .where(and(eq(staffMembers.userId, actorId), eq(staffMembers.role, 'super_admin'), verifiedGoogle))
      .for('update', { of: staffMembers });
    if (!owner) return 'forbidden';

    let targetId: string;
    if (change.mode === 'add') {
      const users = await tx.select({ id: authUsers.id }).from(authUsers)
        .where(and(verifiedGoogle, sql`lower(${authUsers.email}) = lower(${change.email})`)).limit(2);
      if (!users[0] || users.length !== 1) return 'missing';
      targetId = users[0].id;
      const inserted = await tx.insert(staffMembers).values({ userId: targetId, role: change.role })
        .onConflictDoNothing().returning();
      if (!inserted.length) return 'conflict';
    } else {
      targetId = change.id;
      if (targetId === actorId || change.previous === change.role) return 'invalid';
      // The expected role is restricted to non-owner roles by the action schema.
      const match = and(eq(staffMembers.userId, targetId), eq(staffMembers.role, change.previous));
      const changed = change.role
        ? await tx.update(staffMembers).set({ role: change.role }).where(match).returning()
        : await tx.delete(staffMembers).where(match).returning();
      if (!changed.length) return 'conflict';
    }
    await tx.insert(staffActivity).values({
      actorId, targetId, previousRole: change.mode === 'edit' ? change.previous : null, nextRole: change.role,
    });
    return 'saved';
  }));
}
