import Link from 'next/link';
import { cn } from '@/lib/utils';

export type HBar = { id: string; label: string; href?: string; value: string; /** 0 to 100, longer bars are cut. */ percent: number; note?: string; over?: boolean };

/** Bars that lie flat, with the name above and the amount beside it. The length is only a picture: every number is also in words. */
export function HBars({ items }: { items: HBar[] }) {
  return (
    <ul className="flex flex-col gap-3.5">
      {items.map((b) => (
        <li key={b.id} className="flex flex-col gap-1.5 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            {b.href ? <Link href={b.href} className="font-medium">{b.label}</Link> : <span className="font-medium">{b.label}</span>}
            <span className="text-muted-foreground">{b.value}{b.note && <span className={cn('ml-2 font-semibold', b.over && 'text-bad-fg')}>{b.note}</span>}</span>
          </div>
          <div aria-hidden className="h-2.5 overflow-hidden rounded-full bg-secondary">
            <div className={cn('h-full rounded-full', b.over ? 'bg-danger' : 'bg-[var(--series-1)]')} style={{ width: `${Math.max(0, Math.min(100, b.percent))}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
