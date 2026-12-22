import { z } from 'zod';
import { chosen, date, id, name, optional, optionalId } from '@/lib/forms/zod';
import { agendaLines } from '@/lib/governance/status';

export const HELD_AS = ['in_person', 'online', 'both'] as const;
export const meetingSchema = z.object({
  id: id.optional(), type_id: chosen, title: name(2, 160), meets_on: date, starts_at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'timeInvalid'), held_as: z.enum(HELD_AS), venue: name(2, 500), chair_id: optionalId, secretary_id: optionalId,
  agenda: z.string().transform(agendaLines).refine((a) => a.length >= 1 && a.length <= 40 && a.every((x) => x.length <= 500), 'agendaLines'), note: optional(2000),
}).refine((v) => !v.chair_id || v.chair_id !== v.secretary_id, { path: ['secretary_id'], message: 'chairSecretary' });
export const meetingRowSchema = z.object({ id });
export const attendanceSchema = z.object({ id, board: z.array(id).max(500), members: z.array(id).max(20_000) });
export const minutesSchema = z.object({ id, minutes: z.string().trim().min(5, 'minutesShort').max(50_000, 'nameLong') });
export const cancelSchema = z.object({ id, cancelled: z.boolean() });
/** The notice goes out in small groups. `sent` is how many went out before this one. */
export const noticeSchema = z.object({ id, from: z.number().int().min(0).max(20_000), sent: z.number().int().min(0).max(20_000) });
