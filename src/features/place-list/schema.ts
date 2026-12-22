import { z } from 'zod';
import { id, name, optional, optionalId, tick } from '@/lib/forms/zod';

export const placeSchema = z.object({
  id: id.optional(),
  parent_id: optionalId,
  name: name(2, 120),
  name_hi: optional(120),
  code: optional(20),
  active: tick,
});
export const placeChildrenSchema = z.object({ parent_id: optionalId });
