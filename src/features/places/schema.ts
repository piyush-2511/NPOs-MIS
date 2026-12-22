import { z } from 'zod';
import { PLACE_LEVELS } from '@/lib/places/normalize';

const uuid = z.string().uuid('invalid');

export const childrenSchema = z.object({ parentId: uuid.nullable() });
export const searchPlacesSchema = z.object({
  q: z.string().trim().min(2, 'tooShort').max(80),
  parentId: uuid.optional(),
  level: z.enum(PLACE_LEVELS).optional(),
});
export const suggestPlaceSchema = z.object({
  parentId: uuid,
  level: z.enum(['district', 'block', 'panchayat', 'village']),
  name: z.string().trim().min(2, 'nameShort').max(120, 'tooLong'),
  nameHi: z.string().trim().max(120, 'tooLong').optional().or(z.literal('')),
  note: z.string().trim().max(300, 'tooLong').optional().or(z.literal('')),
});
export const resolveSuggestionSchema = z
  .object({ suggestionId: uuid, decision: z.enum(['approve', 'merge', 'reject']), mergeInto: uuid.optional() })
  .refine((v) => v.decision !== 'merge' || !!v.mergeInto, { message: 'mergeTargetRequired', path: ['mergeInto'] });
export const renamePlaceSchema = z.object({
  placeId: uuid,
  name: z.string().trim().min(2, 'nameShort').max(120, 'tooLong'),
  nameHi: z.string().trim().max(120, 'tooLong').optional().or(z.literal('')),
});
