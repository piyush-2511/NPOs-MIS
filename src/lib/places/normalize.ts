/**
 * Place-name normalisation, the same rules as public.normalize_place_name() in Postgres: lower case, punctuation
 * removed, doubled letters collapsed and common transliteration variants folded, so "Chhatra", "Chatra" and
 * "CHATRA." compare equal and "Pattna" matches "Patna".
 */
export function normalizePlaceName(input: string | null | undefined): string {
  return (input ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f ]+/g, ' ')
    .replace(/(ee|ii)/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/(.)\1+/g, '$1')
    .replace(/([kgcjtdpb])h/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when the text is written in Devanagari (Hindi place names are matched on name_hi, not transliterated). */
export const isDevanagari = (s: string) => /[\u0900-\u097f]/.test(s);

export const PLACE_LEVELS = ['state', 'district', 'block', 'panchayat', 'village'] as const;
export type PlaceLevelKey = (typeof PLACE_LEVELS)[number];

/** The level directly below, e.g. district → block. */
export function childLevel(level: PlaceLevelKey): PlaceLevelKey | null {
  const i = PLACE_LEVELS.indexOf(level);
  return i >= 0 && i < PLACE_LEVELS.length - 1 ? PLACE_LEVELS[i + 1]! : null;
}
