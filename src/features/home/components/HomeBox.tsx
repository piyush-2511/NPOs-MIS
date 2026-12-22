import Link from 'next/link';
import { MODULE_ICONS } from '@/config/module-icons';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type BoxSize = 'full' | 'wide' | 'small';
const PLACE: Record<BoxSize, string> = { full: 'min-w-full', wide: 'min-w-full flex-1 sm:min-w-[380px]', small: 'min-w-full flex-1 sm:min-w-[290px]' };

/** One module on Home: its name as a link to the module, and the few numbers that matter today. */
export function HomeBox({ module, title, href, size = 'small', children }: { module: string; title: string; href?: string; size?: BoxSize; children: React.ReactNode }) {
  const Icon = MODULE_ICONS[module] ?? MODULE_ICONS.home!;
  return (
    <Card className={cn('flex flex-col gap-4', PLACE[size])}>
      <h2 className="flex items-center gap-2.5 text-[17px] font-semibold">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-bar text-white"><Icon className="size-[18px]" aria-hidden /></span>
        {href ? <Link href={href}>{title}</Link> : title}
      </h2>
      {children}
    </Card>
  );
}

/** Shown while the numbers of a box are being counted. */
export const BoxWaiting = ({ size }: { size: BoxSize }) => <Card aria-hidden className={cn('h-52 animate-pulse', PLACE[size])} />;

export type BoxNumber = { label: string; value: string; href?: string; late?: boolean };
/** Big numbers beside each other. A number without a page for this person is plain text. */
export function BoxNumbers({ items }: { items: BoxNumber[] }) {
  return (
    <ul className="flex flex-wrap gap-x-8 gap-y-3">
      {items.map((x) => {
        const inside = (
          <>
            <span className={cn('block font-mono text-2xl font-bold tracking-tight', x.late && 'text-bad-fg')}>{x.value}</span>
            <span className="block text-sm text-muted-foreground">{x.label}</span>
          </>
        );
        return <li key={x.label}>{x.href ? <Link href={x.href} className="block rounded-md text-foreground no-underline hover:underline">{inside}</Link> : inside}</li>;
      })}
    </ul>
  );
}
