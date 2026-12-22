import { addDays } from '@/lib/hr/calendar';

/** The periods the dashboards offer. `startMonth` is the first month of the NGO's financial year. */
export const PERIODS = ['week', 'month', 'quarter', 'year', 'lastYear', 'custom'] as const;
export type Period = (typeof PERIODS)[number];

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** A period from the address of a page, or the one the page starts with. */
export const readPeriodName = (v: string | undefined, start: Period): Period => ((PERIODS as readonly string[]).includes(v ?? '') ? (v as Period) : start);

export function periodRange(period: Period, today: string, from?: string, to?: string, startMonth = 4): { from: string; to: string } {
  const [y, m] = today.split('-').map(Number) as [number, number];
  const fy = m >= startMonth ? y : y - 1;
  const year = (first: number) => ({ from: iso(first, startMonth, 1), to: addDays(iso(first + 1, startMonth, 1), -1) });
  switch (period) {
    case 'week': {
      // Monday to Sunday.
      const monday = addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
      return { from: monday, to: addDays(monday, 6) };
    }
    case 'month':
      return { from: iso(y, m, 1), to: iso(y, m, lastDay(y, m)) };
    case 'quarter': {
      const start = Math.floor((m - 1) / 3) * 3 + 1;
      return { from: iso(y, start, 1), to: iso(y, start + 2, lastDay(y, start + 2)) };
    }
    case 'year':
      return year(fy);
    case 'lastYear':
      return year(fy - 1);
    default: {
      const ok = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
      const f = ok(from) ?? iso(fy, startMonth, 1);
      const t = ok(to) ?? today;
      return f <= t ? { from: f, to: t } : { from: t, to: f };
    }
  }
}

/** Every month from the first date to the last, as YYYY-MM. At most 36. */
export function monthsBetween(from: string, to: string) {
  const out: string[] = [];
  let [y, m] = from.split('-').map(Number) as [number, number];
  const end = to.slice(0, 7);
  while (out.length < 36) {
    const k = `${y}-${String(m).padStart(2, '0')}`;
    out.push(k);
    if (k >= end) break;
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}
