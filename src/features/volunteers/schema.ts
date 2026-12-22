import { z } from 'zod';
import { flexInput } from '@/features/employees/schema';
import { date, id, optional, optionalId } from '@/lib/forms/zod';

const chosen = id.or(z.literal('')).refine((v) => v, 'required');
export const volunteerSchema = z.object({ id: id.optional(), type_id: chosen, values: flexInput });
export const activitySchema = z.object({
  id: id.optional(), name_id: chosen, needed: z.string().trim().regex(/^[1-9]\d{0,4}$/, 'numberInvalid').transform(Number), starts_on: date, ends_on: date, department_id: optionalId, branch_id: chosen, contact_id: chosen, stage_id: chosen,
  description: optional(4000), deliverables: optional(4000), file_id: optionalId, skills: z.array(z.object({ skill_id: id, level_id: id.nullable() })).max(20),
}).refine((v) => v.ends_on >= v.starts_on, { path: ['ends_on'], message: 'endBeforeStart' }).refine((v) => new Set(v.skills.map((s) => s.skill_id)).size === v.skills.length, { path: ['skills'], message: 'skillTwice' });
export const assignSchema = z.object({ activity_id: id, volunteer_ids: z.array(id).min(1, 'required').max(200) });
export const hoursSchema = z.object({ activity_id: id, volunteer_id: id, hours: z.string().trim().refine((v) => v === '' || /^\d{1,5}(\.\d)?$/.test(v), 'numberInvalid').transform((v) => (v ? Number(v) : null)) });
export const unassignSchema = z.object({ activity_id: id, volunteer_id: id });
