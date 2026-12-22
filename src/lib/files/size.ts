/** 320 KB, 12.5 MB, 1.25 GB: for people, with at most two decimals. */
export function fileSize(bytes: number): string {
  const units = ['KB', 'MB', 'GB', 'TB'];
  let n = bytes / 1024;
  let u = 0;
  while (n >= 1024 && u < units.length - 1) { n /= 1024; u++; }
  return `${n >= 100 || u === 0 ? Math.round(n) : Math.round(n * 100) / 100} ${units[u]}`;
}
