import { z } from 'zod';
import { date, id, name, optional, optionalId, wholeOrEmpty } from '@/lib/forms/zod';

const chosen = id.or(z.literal('')).refine((v) => v, 'required');
const optionalDate = z.union([z.literal('').transform(() => null), date]).nullish().transform((v) => v ?? null);
export const link = optional(500).refine((v) => !v || /^https?:\/\/\S+$/.test(v), 'websiteInvalid');
export const photoIds = z.array(id).max(20, 'photosMany');

export const postSchema = z.object({
  id: id.optional(), title: name(2, 160), publish_on: optionalDate, platform_id: chosen, format_id: chosen, pillar_id: optionalId, goal_id: optionalId, status_id: chosen, stage_id: chosen,
  program_id: optionalId, assigned_to: optionalId, day_name: optional(160), brief: optional(4000), caption: optional(4000), hashtags: optional(500), call_to_action: optional(300), link, photos: photoIds,
});
export const daySchema = z.object({
  id: id.optional(), name: name(2, 160), name_hi: optional(160), month: z.coerce.number().int().min(1).max(12), day: z.coerce.number().int().min(1).max(31),
  year: wholeOrEmpty.refine((v) => v === null || (v >= 2020 && v <= 2100), 'numberRange'),
}).refine((v) => new Date(Date.UTC(v.year ?? 2024, v.month - 1, v.day)).getUTCMonth() === v.month - 1, { path: ['day'], message: 'dateInvalid' });
