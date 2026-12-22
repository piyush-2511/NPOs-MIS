import { z } from 'zod';
import { link, photoIds } from '@/features/content-calendar/schema';
import { id, name, optional, optionalId } from '@/lib/forms/zod';

const chosen = id.or(z.literal('')).refine((v) => v, 'required');
export const storySchema = z.object({
  id: id.optional(), kind_id: chosen, title: name(2, 160), language_id: chosen, status_id: chosen, program_id: optionalId, summary: optional(1000), story_text: optional(20000), published_link: link,
  goal: optional(300), audience: optional(1000), key_messages: optional(2000), timeline: optional(300), hashtags: optional(500), channels: z.array(id).max(20), themes: z.array(id).max(20), photos: photoIds,
});
