/**
 * Results framework helpers: reporting periods on the Indian financial year, progress towards target (respecting
 * whether higher or lower is better) and a simple on-track / at-risk / off-track status against elapsed time.
 */
export type Frequency = 'monthly' | 'quarterly' | 'half_yearly' | 'annual';
export type Period = { key: string; start: string; end: string };

const pad = (n: number) => String(n).padStart(2, '0');
const lastDay = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();

export function periodOf(freq: Frequency, date: string): Period {
  const y = Number(date.slice(0, 4));
  const m0 = Number(date.slice(5, 7)) - 1;
  const fy = m0 >= 3 ? y : y - 1;
  if (freq === 'monthly') return { key: `${y}-${pad(m0 + 1)}`, start: `${y}-${pad(m0 + 1)}-01`, end: `${y}-${pad(m0 + 1)}-${pad(lastDay(y, m0))}` };
  if (freq === 'annual') return { key: `${fy}`, start: `${fy}-04-01`, end: `${fy + 1}-03-31` };
  if (freq === 'half_yearly') {
    const h = m0 >= 3 && m0 <= 8 ? 1 : 2;
    return h === 1 ? { key: `${fy}-H1`, start: `${fy}-04-01`, end: `${fy}-09-30` } : { key: `${fy}-H2`, start: `${fy}-10-01`, end: `${fy + 1}-03-31` };
  }
  const q = Math.floor(((m0 - 3 + 12) % 12) / 3) + 1;
  const sm0 = (3 + (q - 1) * 3) % 12;
  const sy = sm0 < 3 ? fy + 1 : fy;
  const em0 = (sm0 + 2) % 12;
  return { key: `${fy}-Q${q}`, start: `${sy}-${pad(sm0 + 1)}-01`, end: `${sy}-${pad(em0 + 1)}-${pad(lastDay(sy, em0))}` };
}

/** The last `count` periods ending with the one containing `date`, oldest first. */
export function recentPeriods(freq: Frequency, date: string, count: number): Period[] {
  const out: Period[] = [];
  let cursor = date;
  for (let i = 0; i < count; i++) {
    const p = periodOf(freq, cursor);
    out.unshift(p);
    const d = new Date(`${p.start}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    cursor = d.toISOString().slice(0, 10);
  }
  return out;
}

/** Share of the way from baseline to target (0–100+; can exceed 100). Works for "decrease" indicators too. */
export function progressPct(baseline: number, target: number, current: number | null): number | null {
  if (current === null || current === undefined) return null;
  if (target === baseline) return current === target ? 100 : 0;
  return Math.round(((current - baseline) / (target - baseline)) * 1000) / 10;
}

export type TrackStatus = 'achieved' | 'on_track' | 'at_risk' | 'off_track' | 'no_data';

/**
 * Compare progress with time elapsed between programme start and the target date: within 10 points of the expected
 * share is on track, within 25 at risk, beyond that off track.
 */
export function trackStatus(progress: number | null, start: string | null, targetDate: string | null, today: string): TrackStatus {
  if (progress === null) return 'no_data';
  if (progress >= 100) return 'achieved';
  if (!start || !targetDate || targetDate <= start) return progress >= 50 ? 'on_track' : 'at_risk';
  const span = new Date(`${targetDate}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime();
  const gone = Math.min(1, Math.max(0, (new Date(`${today}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / span));
  const gap = gone * 100 - progress;
  return gap <= 10 ? 'on_track' : gap <= 25 ? 'at_risk' : 'off_track';
}

/** Cumulative indicators (counts) add period values; percentages and averages use the latest period. */
export function currentValue(unit: 'number' | 'percent' | 'currency', values: { period_start: string; value: number }[], cumulative: boolean): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a.period_start.localeCompare(b.period_start));
  if (unit !== 'percent' && cumulative) return Math.round(sorted.reduce((a, v) => a + Number(v.value), 0) * 100) / 100;
  return Number(sorted[sorted.length - 1]!.value);
}
