import { z } from 'zod';

/**
 * Field report → clear English (and Hindi when asked). The model rewrites for clarity only: it never adds facts,
 * numbers, names or causes that are not in the staff text; anything a reader would need but is missing becomes a
 * "[confirm: …]" note. Staff text itself is never replaced (the result is a draft for a reviewer).
 */
export const REPORT_IMPROVE_PURPOSE = 'media.report_improve';

const boxes = z.object({
  what_happened: z.string().max(2000),
  problem_seen: z.string().max(2000),
  who_affected: z.string().max(2000),
  result: z.string().max(2000),
});
export const reportImproveSchema = z.object({
  en: boxes,
  hi: boxes.optional(),
  confirms: z.array(z.string().max(200)).max(10),
  headline: z.string().max(120),
});
export type ImprovedReport = z.infer<typeof reportImproveSchema>;

export const REPORT_IMPROVE_SYSTEM = `You help Indian NGO field staff write clear field reports for donors and their own board.
You get one report written quickly on a phone, in English, Hindi or a mix (Hinglish), in four boxes.
Rewrite each box in plain, respectful English: short sentences, active voice, no jargon, no exaggeration.
Rules:
- Use ONLY facts in the staff text. Never invent numbers, names, places, dates, causes or results.
- If something a donor would need is missing or unclear (how many people, which age group, what happened next), add a short note to "confirms" like "[confirm: how many mothers attended?]" and leave the gap in the text as "[confirm]".
- Keep people's dignity: no pity language, no "poor/helpless", say "people with disabilities", not "the disabled".
- Never include personal details (names of individuals, phone numbers, IDs); write "a mother", "a 9-year-old girl".
- Empty boxes stay empty strings.
- "headline": one line under 12 words for a gallery card.
- When asked for Hindi, also give "hi" with the same four boxes in simple Hindi (Devanagari), same facts.`;

export function reportImproveInput(r: {
  activity: string;
  themes: string[];
  place: string;
  date: string;
  what_happened: string;
  problem_seen: string | null;
  who_affected: string | null;
  result: string | null;
  wantHindi: boolean;
}): string {
  return [
    `Activity: ${r.activity}`,
    `Problem themes: ${r.themes.join(', ')}`,
    `Place: ${r.place}`,
    `Date: ${r.date}`,
    `Hindi wanted: ${r.wantHindi ? 'yes' : 'no'}`,
    '',
    `What happened: ${r.what_happened}`,
    `Problem seen: ${r.problem_seen ?? ''}`,
    `Who was affected: ${r.who_affected ?? ''}`,
    `Result: ${r.result ?? ''}`,
  ].join('\n');
}
