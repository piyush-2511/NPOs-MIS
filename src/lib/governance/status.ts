import { addDays } from '@/lib/hr/calendar';

/** What the dates of a record mean today. The same rules are used by the lists, the overview and the downloads. */
export const TERM_SOON = 120;
export const RENEW_SOON = 180;

export function termState(today: string, starts: string, ends: string | null): 'coming' | 'current' | 'soon' | 'past' {
  if (starts > today) return 'coming';
  if (!ends) return 'current';
  if (ends < today) return 'past';
  return ends <= addDays(today, TERM_SOON) ? 'soon' : 'current';
}
export function registrationState(today: string, ends: string | null): 'valid' | 'soon' | 'expired' {
  if (!ends) return 'valid';
  if (ends < today) return 'expired';
  return ends <= addDays(today, RENEW_SOON) ? 'soon' : 'valid';
}
/** A registration that ran out is no problem once a newer one of the same type is there. */
export const isRenewed = (r: { id: string; type_id: string; valid_to: string | null }, all: { id: string; type_id: string; valid_to: string | null }[]) =>
  all.some((n) => n.id !== r.id && n.type_id === r.type_id && r.valid_to !== null && (n.valid_to === null || n.valid_to > r.valid_to));
export function filingState(today: string, status: string, due: string): 'filed' | 'overdue' | 'in_progress' | 'pending' {
  if (status === 'filed') return 'filed';
  if (due < today) return 'overdue';
  return status === 'in_progress' ? 'in_progress' : 'pending';
}

export type Answer = 'yes' | 'partly' | 'no' | 'not_needed';
/** Partly counts as half. What is not needed does not count at all. */
export function readyPercent(results: readonly string[]): number {
  const counted = results.filter((r) => r !== 'not_needed');
  if (!counted.length) return 100;
  return Math.round((counted.reduce((s, r) => s + (r === 'yes' ? 1 : r === 'partly' ? 0.5 : 0), 0) / counted.length) * 100);
}
/** The papers an NGO must have, and how many of them are ready. Papers that are hidden or not needed do not count. */
export function mustHaves(papers: readonly { active: boolean; must_have: boolean; result: string }[]) {
  const must = papers.filter((p) => p.active && p.must_have && p.result !== 'not_needed');
  return { have: must.filter((p) => p.result === 'yes').length, all: must.length };
}
/** The agenda is typed with one point on each line. */
export const agendaLines = (text: string) => text.split(/\r?\n/).map((l) => l.replace(/^\s*(\d+[.)]|[-•*])\s+/, '').trim()).filter(Boolean);
