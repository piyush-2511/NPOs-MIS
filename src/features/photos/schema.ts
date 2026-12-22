import { z } from 'zod';
import { date, id, optional, optionalId, tick, wholeOrEmpty } from '@/lib/forms/zod';

const chosen = id.or(z.literal('')).refine((v) => v, 'required');
export const CONSENT = ['yes', 'no', 'unknown'] as const;
export const MAX_PHOTOS = 20;
export const MAX_THEMES = 3;
export const MAX_DOWNLOAD = 200;
const consent = z.enum(CONSENT, 'required');
const rating = z.union([z.literal('').transform(() => null), z.coerce.number().int().min(1).max(5)]).nullish().transform((v) => v ?? null);

const words = {
  program_id: chosen, place_id: optionalId, place_name: optional(160), activity_type_id: chosen, event_on: date, taken_by: optional(120),
  what_happened: z.string().trim().min(5, 'whatShort').max(2000, 'nameLong'), problem: optional(2000), who_affected: optional(2000), result: optional(2000),
  beneficiaries_count: wholeOrEmpty, themes: z.array(id).max(MAX_THEMES, 'themesMany'),
};
const placed = (v: { place_id: string | null; place_name: string | null }) => !!v.place_id || !!v.place_name;
/** `client_key` is made on the phone, so sending again after a lost connection makes no second report. */
export const reportSchema = z.object({ client_key: id, ...words }).refine(placed, { path: ['place_name'], message: 'required' });
export const reportEditSchema = z.object({ id, ...words }).refine(placed, { path: ['place_name'], message: 'required' });
export const photoSchema = z.object({
  client_key: id, report_id: id, file_id: id, thumb_file_id: id, hash: z.string().regex(/^[0-9a-f]{64}$/).nullable(), consent, children: z.boolean(),
  rating: z.number().int().min(1).max(5).nullable(), note: optional(500),
});
export const photoEditSchema = z.object({ id, consent, children: tick, rating, note: optional(500) });
export const hashesSchema = z.object({ hashes: z.array(z.string().regex(/^[0-9a-f]{64}$/)).max(100) });
export const reviewSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('approve'), ids: z.array(id).min(1).max(200) }),
  z.object({ decision: z.literal('reject'), ids: z.array(id).min(1).max(200), reason: z.string().trim().min(3, 'reasonNeeded').max(500, 'nameLong') }),
]);
export const trashSchema = z.object({ ids: z.array(id).min(1).max(200), trash: z.boolean() });
export const homeSchema = z.object({ id, title: z.string().trim().max(120, 'nameLong').refine((v) => v === '' || v.length >= 2, 'nameShort') });
export const personSchema = z.object({ photo_id: id, who: chosen });
export const downloadSchema = z.object({ ids: z.array(id).min(1).max(MAX_DOWNLOAD, 'photosMany') });
export const pickSchema = z.object({ q: z.string().max(100), program_id: optionalId, page: z.number().int().min(1).max(500) });
