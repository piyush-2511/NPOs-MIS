/** The periods the Program dashboard offers. Financial years run from April to March. */
export const PERIODS = ['month', 'quarter', 'year', 'lastYear', 'custom'] as const;
export type Period = (typeof PERIODS)[number];

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function periodRange(period: Period, today: string, from?: string, to?: string): { from: string; to: string } {
  const [y, m] = today.split('-').map(Number) as [number, number];
  const fy = m >= 4 ? y : y - 1;
  switch (period) {
    case 'month':
      return { from: iso(y, m, 1), to: iso(y, m, lastDay(y, m)) };
    case 'quarter': {
      const start = Math.floor((m - 1) / 3) * 3 + 1;
      return { from: iso(y, start, 1), to: iso(y, start + 2, lastDay(y, start + 2)) };
    }
    case 'year':
      return { from: iso(fy, 4, 1), to: iso(fy + 1, 3, 31) };
    case 'lastYear':
      return { from: iso(fy - 1, 4, 1), to: iso(fy, 3, 31) };
    default: {
      const ok = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
      const f = ok(from) ?? iso(fy, 4, 1);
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
