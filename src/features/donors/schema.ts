import { z } from 'zod';
import { id } from '@/lib/forms/zod';

const flexInput = z.record(z.string().max(80), z.union([z.string().max(5000), z.array(z.string().max(200)).max(100), z.boolean()]));

export const donorSchema = z.object({ id: id.optional(), type_id: id.or(z.literal('')).refine((v) => v, 'required'), values: flexInput });
export const donorEntrySchema = z.object({ donor_id: id, section_id: id, entry_id: id.optional(), values: flexInput });
export const donorRowSchema = z.object({ id });
export const donorTrashSchema = z.object({ id, trash: z.boolean() });
export const findDonorsSchema = z.object({ q: z.string().max(100) });

export const OTHER_IDS = ['passport', 'voter_id', 'driving_licence', 'tax_id', 'ration_card'] as const;
export const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
/** Left empty when changing other details: the saved number is kept. "remove" takes it away. */
export const donorIdSchema = z.object({
  donor_id: id,
  pan: z.string().trim().transform((v) => v.replace(/\s/g, '').toUpperCase()).refine((v) => v === '' || PAN.test(v), 'panInvalid'),
  other_id_type: z.enum(OTHER_IDS).or(z.literal('').transform(() => null)).nullish().transform((v) => v ?? null),
  other_id: z.string().trim().max(40, 'nameLong'),
});
