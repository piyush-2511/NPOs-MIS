'use client';

import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';

export type BarGroup = { label: string; values: number[] };
type Props = {
  title: string; groups: BarGroup[]; series: string[]; tableLabel: string; emptyLabel: string; totalLabel: string;
  locale: Locale;
  /** Show the legend even for one series, when its name says something (such as which gender). */
  legend?: boolean;
};

const H = 240;
const EDGE = { r: 8, t: 12, b: 30 };
const COLOURS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'];

/** A bar that is round on top and flat where it stands. */
function bar(x: number, y: number, w: number, bottom: number) {
  const r = Math.min(4, w / 2, bottom - y);
  return `M${x},${bottom}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${bottom}Z`;
}

/** Rounds the top of the scale up to 1, 2 or 5 times a power of ten, so the grid lines fall on whole numbers. */
function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const m = [1, 2, 2.5, 5, 10].find((x) => x * p >= v)!;
  return m * p;
}

/**
 * Counts side by side for each group (such as each age group split by gender), with up to four series. A legend names
 * the series, hovering a group shows its numbers, and the same numbers are in the table below, so colour is never the
 * only way to read it.
 */
export function GroupedBars({ title, groups, series, tableLabel, emptyLabel, totalLabel, locale, legend }: Props) {
  const format = (n: number) => formatNumber(n, locale);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(600);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e!.contentRect.width))));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const total = groups.reduce((s, g) => s + g.values.reduce((a, b) => a + b, 0), 0);
  if (!groups.length || total === 0) return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  const max = niceMax(Math.max(...groups.flatMap((g) => g.values)));
  // The left edge is as wide as the longest number on the axis, such as 2,00,000.
  const PAD = { ...EDGE, l: Math.max(44, format(max).length * 6.5 + 14) };
  const bottom = H - PAD.b;
  const step = (W - PAD.l - PAD.r) / groups.length;
  const n = series.length;
  const gap = 2;
  const w = Math.min(24, Math.max(3, (step * 0.72 - gap * (n - 1)) / n));
  const y = (v: number) => bottom - ((bottom - PAD.t) * v) / max;
  const every = Math.max(1, Math.ceil(56 / step));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => max * f);
  return (
    <figure className="m-0">
      {(n > 1 || legend) && (
        <ul className="mb-2 flex flex-wrap gap-4 text-sm">
          {series.map((s, i) => <li key={s} className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-sm" style={{ background: COLOURS[i] }} />{s}</li>)}
        </ul>
      )}
      <div ref={box} className="relative" onPointerLeave={() => setAt(null)}>
        <svg width={W} height={H} role="img" aria-label={title} className="block max-w-full">
          {ticks.map((v, i) => (
            <g key={i}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={i ? 0.5 : 1} />
              <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--muted-foreground)">{format(v)}</text>
            </g>
          ))}
          {groups.map((g, i) => {
            const left = PAD.l + step * i + (step - (w * n + gap * (n - 1))) / 2;
            return (
              <g key={g.label} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
                <rect x={PAD.l + step * i} y={PAD.t} width={step} height={bottom - PAD.t} fill={at === i ? 'var(--secondary)' : 'transparent'} />
                {g.values.map((v, j) => v > 0 && <path key={j} d={bar(left + j * (w + gap), y(v), w, bottom)} fill={COLOURS[j]} />)}
                {i % every === 0 && (
                  <text x={PAD.l + step * (i + 0.5)} y={H - 10} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">
                    {g.label.length > 14 ? `${g.label.slice(0, 13)}…` : g.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {at !== null && groups[at] && (
          <div
            className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-md"
            style={{ left: Math.min(Math.max(PAD.l + step * (at + 0.5), 90), W - 90), transform: 'translateX(-50%)' }}
          >
            <p className="font-semibold">{groups[at].label}</p>
            {series.map((s, i) => (
              <p key={s} className="flex items-center gap-2">
                <span aria-hidden className="size-2 rounded-sm" style={{ background: COLOURS[i] }} />{s}<span className="ml-auto pl-3 font-mono">{format(groups[at]!.values[i] ?? 0)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted-foreground">{tableLabel}</summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-left">
              <th scope="col" className="py-1"><span className="sr-only">{title}</span></th>
              {series.map((s) => <th key={s} scope="col" className="py-1 text-right font-semibold">{s}</th>)}
              {n > 1 && <th scope="col" className="py-1 text-right font-semibold">{totalLabel}</th>}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.label} className="border-t border-border/60">
                <th scope="row" className="py-1 text-left font-normal">{g.label}</th>
                {series.map((s, i) => <td key={s} className="py-1 text-right font-mono">{format(g.values[i] ?? 0)}</td>)}
                {n > 1 && <td className="py-1 text-right font-mono">{format(g.values.reduce((a, b) => a + b, 0))}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
