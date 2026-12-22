import Link from 'next/link';
import { ChevronRightIcon, HouseIcon } from 'lucide-react';

/** Top of every page, as in the mock: where you are on the left, the main buttons on the right. The last part is the page title. */
export function PageHead({ home, trail = [], title, intro, children }: {
  /** Text for screen readers on the house icon. */
  home: string;
  trail?: { label: string; href?: string }[];
  title: string;
  intro?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 text-[15px]">
          <Link href="/" aria-label={home} className="grid size-8 place-items-center rounded-md text-foreground hover:bg-card"><HouseIcon className="size-4" aria-hidden /></Link>
          {trail.map((c) => (
            <span key={c.label} className="flex items-center gap-1.5 text-muted-foreground">
              <ChevronRightIcon className="size-3.5" aria-hidden />
              {c.href ? <Link href={c.href} className="text-link no-underline hover:underline">{c.label}</Link> : c.label}
            </span>
          ))}
          <ChevronRightIcon className="size-3.5 text-muted-foreground" aria-hidden />
          <h1 className="min-w-0 break-words font-bold">{title}</h1>
        </div>
        {intro && <p className="max-w-3xl pl-1.5 text-sm text-muted-foreground">{intro}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
