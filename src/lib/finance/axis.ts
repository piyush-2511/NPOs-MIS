/** A round number at or above the largest value, so the axis of a chart reads 0, 25,000, 50,000 … in four steps. */
export function niceMax(value: number): number {
  if (value <= 0) return 4000;
  const raw = value / 4;
  const size = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * size >= raw)! * size;
  return step * 4;
}
