/** The financial year of a date as 2627, for an NGO whose year starts in `startMonth` (1 to 12). */
export function financialYear(today: string, startMonth: number): string {
  const [year, month] = today.split('-').map(Number) as [number, number];
  const start = month < startMonth ? year - 1 : year;
  const two = (n: number) => String(n % 100).padStart(2, '0');
  return two(start) + two(start + 1);
}

/** How the next number will look. The database makes the real one in the same way (app.next_number). */
export function exampleNumber(s: { pattern: string; digits: number; next: number; branch: string; fy: string }): string {
  return s.pattern.replaceAll('{BRANCH}', s.branch).replaceAll('{FY}', s.fy).replaceAll('{N}', String(s.next).padStart(s.digits, '0'));
}

/** A copy of the list with one item moved one place up or down. */
export function moved(ids: string[], from: number, step: -1 | 1): string[] {
  const to = from + step;
  if (to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}
