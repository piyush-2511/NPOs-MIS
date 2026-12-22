import type { BarGroup } from '@/components/patterns/GroupedBars';
import type { HBar } from '@/components/patterns/HBars';
import type { CountRow } from './queries';

export const AGE_BANDS = ['u5', '5_15', '15_25', '25_50', '50p', 'none'] as const;
export const OTHER = '__other';

/**
 * The genders to show as series: the three with the most people, then one "other or not given" for the rest, because
 * more than four colours side by side cannot be told apart.
 */
export function genderSeries(rows: CountRow[], chart: string, field: 'a' | 'b') {
  const total = new Map<string, number>();
  for (const r of rows) if (r.chart === chart) total.set(r[field] ?? '', (total.get(r[field] ?? '') ?? 0) + r.n);
  const named = [...total.entries()].filter(([k]) => k).sort((x, y) => y[1] - x[1]);
  const shown = named.slice(0, total.size > 4 || total.has('') ? 3 : 4).map(([k]) => k);
  const rest = [...total.keys()].some((k) => !shown.includes(k));
  return { keys: rest ? [...shown, OTHER] : shown, slot: (k: string | null) => (shown.includes(k ?? '') ? k! : OTHER) };
}

/** One group per value of `a`, with the counts split by gender (held in `b`). */
export function splitByGender(rows: CountRow[], chart: string, order: string[] | null, label: (a: string) => string) {
  const { keys, slot } = genderSeries(rows, chart, 'b');
  const groups = new Map<string, number[]>();
  for (const a of order ?? []) groups.set(a, keys.map(() => 0));
  for (const r of rows) {
    if (r.chart !== chart) continue;
    const a = r.a ?? '';
    if (!groups.has(a)) groups.set(a, keys.map(() => 0));
    groups.get(a)![keys.indexOf(slot(r.b))]! += r.n;
  }
  let list = [...groups.entries()];
  if (!order) list = list.sort((x, y) => y[1].reduce((s, v) => s + v, 0) - x[1].reduce((s, v) => s + v, 0));
  return { keys, groups: list.map(([a, values]): BarGroup => ({ label: label(a), values })) };
}

/** Flat bars for a count by one value, largest first. */
export function flatBars(rows: CountRow[], chart: string, label: (a: string) => string, text: (n: number) => string, href?: (a: string) => string): HBar[] {
  const own = rows.filter((r) => r.chart === chart);
  const merged = new Map<string, number>();
  for (const r of own) merged.set(r.a ?? '', (merged.get(r.a ?? '') ?? 0) + r.n);
  const max = Math.max(1, ...merged.values());
  return [...merged.entries()].sort((x, y) => y[1] - x[1]).map(([a, n]) => ({ id: a || OTHER, label: label(a), value: text(n), percent: (n / max) * 100, href: a && href ? href(a) : undefined }));
}

/** A count for every month of the period, with months that had none shown as 0. */
export function byMonth(rows: CountRow[], chart: string, months: string[], label: (m: string) => string): BarGroup[] {
  const n = new Map(rows.filter((r) => r.chart === chart).map((r) => [r.a ?? '', r.n]));
  return months.map((m) => ({ label: label(m), values: [n.get(m) ?? 0] }));
}
