export type SpecialDay = { id: string; month: number; day: number; year: number | null; name: string; name_hi: string | null; active: boolean };
const two = (n: number) => String(n).padStart(2, '0');
const add = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** "2026-12" when it is a month, otherwise the month of `today`. */
export const monthOf = (value: string | undefined, today: string) => (value && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value) ? value : today.slice(0, 7));
export function moveMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}
export const lastDay = (month: string) => add(`${moveMonth(month, 1)}-01`, -1);

/** The weeks of a month from Monday to Sunday. Places outside the month are null. */
export function weeksOf(month: string): (string | null)[][] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const before = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const count = Number(lastDay(month).slice(8));
  const cells: (string | null)[] = [...Array<null>(before).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${two(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** The special days between two dates, in order. A day without a year comes every year. */
export function daysBetween(days: SpecialDay[], from: string, to: string): (SpecialDay & { date: string })[] {
  const out: (SpecialDay & { date: string })[] = [];
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
    for (const d of days) {
      const date = `${y}-${two(d.month)}-${two(d.day)}`;
      // 29 February is left out in other years.
      if (d.active && (d.year === null || d.year === y) && date >= from && date <= to && add(date, 0) === date) out.push({ ...d, date });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}
export const addDays = add;
export const daysUntil = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
