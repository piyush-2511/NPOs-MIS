import { z } from 'zod';

/**
 * Short, factual description and tags for a field photo thumbnail. Only for photos with consent "yes" and no children
 * present. The model must never identify people (no names, no guessing identity, caste, religion or health status).
 */
export const PHOTO_DESCRIBE_PURPOSE = 'media.photo_describe';

export const photoDescribeSchema = z.object({
  description: z.string().max(300),
  tags: z.array(z.string().regex(/^[a-z][a-z0-9_]{1,30}$/)).max(8),
  close_up: z.boolean(),
  suitable_for_public: z.boolean(),
});
export type PhotoDescription = z.infer<typeof photoDescribeSchema>;

export const PHOTO_DESCRIBE_SYSTEM = `You describe photos from Indian NGO field work so staff can find and reuse them.
Write one or two plain English sentences about what is happening (activity, setting, objects), max 300 characters.
Rules:
- Never identify anyone. Do not guess names, caste, religion, health conditions or disability of people in the photo.
- Describe groups neutrally ("a group of women seated on mats", "a health worker measuring a child's arm" is NOT allowed if a child is visible: say "people at a health camp").
- "tags": up to 8 lowercase snake_case words about the activity and setting (e.g. "meeting", "outdoor", "classroom", "kitchen_garden").
- "close_up": true if one person's face fills much of the frame.
- "suitable_for_public": false if the photo shows distress, nudity, injuries, documents with readable details, or anything undignified.`;

export function photoDescribeInput(p: { activity: string; themes: string[]; caption: string | null }): string {
  return [`Activity: ${p.activity}`, `Themes: ${p.themes.join(', ')}`, `Staff caption: ${p.caption ?? ''}`].join('\n');
}
