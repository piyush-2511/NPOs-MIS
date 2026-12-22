import { z } from 'zod';
import { amountOrZero, date, id, name, optional, optionalId, wholeOrEmpty } from '@/lib/forms/zod';

export const externalSchema = z.object({
  id: id.optional(),
  name: name(2, 160),
  branch_id: id.or(z.literal('')).refine((v) => v, 'required'),
  location: optional(200),
  department_id: optionalId,
  category_id: optionalId,
  program_id: optionalId,
  participants: wholeOrEmpty,
  starts_on: date,
  ends_on: date,
  trainer: optional(160),
  contribution_cash: amountOrZero,
  contribution_kind: optional(500),
  outcome: optional(2000),
  follow_up: optional(2000),
  file_id: optionalId,
}).refine((v) => v.ends_on >= v.starts_on, { path: ['ends_on'], message: 'endBeforeStart' });
