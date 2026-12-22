import { isDevanagari, normalizePlaceName } from './normalize';

/**
 * Trigram similarity as pg_trgm computes it (words padded with two spaces before and one after, shared trigrams over
 * all trigrams). Postgres does the searching (match_places); this mirrors it in the browser so a "did you mean
 * Chatra?" warning appears while typing, and for tests.
 */
function trigrams(s: string): Set<string> {
  const out = new Set<string>();
  for (const w of s.split(' ').filter(Boolean)) {
    const p = `  ${w} `;
    for (let i = 0; i + 3 <= p.length; i++) out.add(p.slice(i, i + 3));
  }
  return out;
}

export function similarity(a: string, b: string): number {
  const A = trigrams(normalizePlaceName(a));
  const B = trigrams(normalizePlaceName(b));
  if (!A.size || !B.size) return 0;
  let shared = 0;
  for (const t of A) if (B.has(t)) shared++;
  return shared / (A.size + B.size - shared);
}

export type PlaceCandidate = { id: string; name: string; name_hi?: string | null; path?: string };

/** Above this, two names are probably the same place spelled differently. pg_trgm's default threshold is 0.3. */
export const WARN_THRESHOLD = 0.45;
/** Between this and WARN_THRESHOLD a human (or, for Devanagari vs English, AI) should decide. */
export const BORDERLINE = 0.3;

export type NameCheck =
  | { kind: 'exact'; place: PlaceCandidate }
  | { kind: 'similar'; place: PlaceCandidate; score: number }
  | { kind: 'borderline'; place: PlaceCandidate; score: number }
  | { kind: 'new' };

/** Compare a typed name with existing places under the same parent. */
export function checkPlaceName(typed: string, candidates: PlaceCandidate[]): NameCheck {
  const n = normalizePlaceName(typed);
  if (!n) return { kind: 'new' };
  const hindi = isDevanagari(typed);
  let best: { place: PlaceCandidate; score: number } | null = null;
  for (const c of candidates) {
    const target = hindi ? (c.name_hi ?? '') : c.name;
    if (!target) continue;
    if (normalizePlaceName(target) === n) return { kind: 'exact', place: c };
    const score = similarity(typed, target);
    if (!best || score > best.score) best = { place: c, score };
  }
  if (!best) return { kind: 'new' };
  if (best.score >= WARN_THRESHOLD) return { kind: 'similar', ...best };
  if (best.score >= BORDERLINE) return { kind: 'borderline', ...best };
  return { kind: 'new' };
}
