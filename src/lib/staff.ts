import { z } from 'zod';

export const teamRoles = ['admin', 'content_editor', 'question_manager', 'reviewer'] as const;
const role = z.enum(teamRoles);

export const changeSchema = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('add'), email: z.email().max(255), role }),
  z.strictObject({ mode: z.literal('edit'), id: z.uuid(), previous: role, role: role.nullable() }),
]);

export type StaffChange = z.infer<typeof changeSchema>;
export type ChangeStatus = 'saved' | 'forbidden' | 'missing' | 'conflict' | 'invalid' | 'failed';
