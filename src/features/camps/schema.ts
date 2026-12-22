import { z } from 'zod';
import { date, id, name, optional, optionalId } from '@/lib/forms/zod';

export const campSchema = z.object({
  id: id.optional(),
  name: name(2, 160),
  type_id: optionalId,
  branch_id: id.or(z.literal('')).refine((v) => v, 'required'),
  department_id: optionalId,
  provider_id: optionalId,
  program_id: optionalId,
  place_id: optionalId,
  starts_on: date,
  ends_on: date,
  funder: optional(160),
  /** Left out when the person may not see donors, so a chosen donor stays. */
  donor_id: z.union([z.literal('').transform(() => null), id]).nullish(),
  file_id: optionalId,
  note: optional(2000),
}).refine((v) => v.ends_on >= v.starts_on, { path: ['ends_on'], message: 'endBeforeStart' });

export const campMemberSchema = z.object({ camp_id: id, who: id.or(z.literal('')).refine((v) => v, 'required') });
export const removeCampMemberSchema = z.object({ camp_id: id, beneficiary_id: id });
