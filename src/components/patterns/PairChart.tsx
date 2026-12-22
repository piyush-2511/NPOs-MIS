'use client';

import { useEffect, useRef, useState } from 'react';

type Point = { label: string; full: string; a: number; b: number };
type Props = { points: Point[]; names: [string, string]; texts: string[][]; axis: string[]; max: number; tableLabel: string; title: string };

const H = 230;
const PAD = { l: 58, r: 8, t: 10, b: 26 };
const COLOURS = ['var(--series-1)', 'var(--series-2)'];

/** A bar that is round on top and flat where it stands. */
function bar(x: number, y: number, w: number, bottom: number) {
  const r = Math.min(4, w / 2, bottom - y);
  return `M${x},${bottom}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${bottom}Z`;
}

/**
 * Two bars for each month, with a legend, a small window on hover and a table below. `texts` has the written amounts of
 * each point, `axis` the labels from 0 to `max`.
 */
export function PairChart({ points, names, texts, axis, max, tableLabel, title }: Props) {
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
  const bottom = H - PAD.b;
  const step = (W - PAD.l - PAD.r) / points.length;
  const w = Math.min(22, Math.max(3, step * 0.32));
  const y = (v: number) => bottom - ((bottom - PAD.t) * v) / max;
  const every = Math.ceil(34 / step);
  return (
    <figure className="m-0">
      <ul className="mb-2 flex flex-wrap gap-4 text-sm">
        {names.map((n, i) => <li key={n} className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-sm" style={{ background: COLOURS[i] }} />{n}</li>)}
      </ul>
      <div ref={box} className="relative" onPointerLeave={() => setAt(null)}>
        <svg width={W} height={H} role="img" aria-label={title} className="block max-w-full">
          {axis.map((label, i) => {
            const gy = y((max * i) / (axis.length - 1));
            return (
              <g key={i}>
                <line x1={PAD.l} x2={W - PAD.r} y1={gy} y2={gy} stroke="var(--border)" strokeWidth={i ? 0.5 : 1} />
                <text x={PAD.l - 8} y={gy + 4} textAnchor="end" fontSize={11} fill="var(--muted-foreground)">{label}</text>
              </g>
            );
          })}
          {points.map((p, i) => {
            const mid = PAD.l + step * (i + 0.5);
            return (
              <g key={p.full} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
                <rect x={PAD.l + step * i} y={PAD.t} width={step} height={bottom - PAD.t} fill={at === i ? 'var(--secondary)' : 'transparent'} />
                {p.a > 0 && <path d={bar(mid - w - 1, y(p.a), w, bottom)} fill={COLOURS[0]} />}
                {p.b > 0 && <path d={bar(mid + 1, y(p.b), w, bottom)} fill={COLOURS[1]} />}
                {i % every === 0 && <text x={mid} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">{p.label}</text>}
              </g>
            );
          })}
        </svg>
        {at !== null && points[at] && (
          <div
            className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-md"
            style={{ left: Math.min(Math.max(PAD.l + step * (at + 0.5), 80), W - 80), transform: 'translateX(-50%)' }}
          >
            <p className="font-semibold">{points[at].full}</p>
            {names.map((n, i) => <p key={n} className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-sm" style={{ background: COLOURS[i] }} />{n} <span className="ml-auto font-mono">{texts[at]![i]}</span></p>)}
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted-foreground">{tableLabel}</summary>
        <table className="mt-2 w-full">
          <thead><tr className="text-left"><th scope="col" className="py-1"><span className="sr-only">{title}</span></th>{names.map((n) => <th key={n} scope="col" className="py-1 text-right font-semibold">{n}</th>)}</tr></thead>
          <tbody>
            {points.map((p, i) => <tr key={p.full} className="border-t border-border/60"><th scope="row" className="py-1 text-left font-normal">{p.full}</th>{texts[i]!.map((x, j) => <td key={j} className="py-1 text-right font-mono">{x}</td>)}</tr>)}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
