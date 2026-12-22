'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { HouseIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { MODULE_ICONS } from '@/config/module-icons';
import { menuFor, type PageDef } from '@/config/modules';
import { usePermissions } from '@/hooks/useCan';
import { cn } from '@/lib/utils';

const isIn = (path: string, href: string) => path === href || (href !== '/' && path.startsWith(`${href}/`));
const row = 'flex w-full items-center gap-3 text-left text-sidebar-foreground no-underline hover:bg-white/10';
const here = 'bg-white/10 font-semibold text-white shadow-[inset_4px_0_0_var(--green)]';

/** The dark-blue menu of the mock: one module open at a time. Shows only finished pages that this person may open. */
export function Sidebar({ branch, footer }: { branch?: string | null; footer?: React.ReactNode }) {
  const t = useTranslations('common');
  const path = usePathname();
  const menu = menuFor(usePermissions());
  const current = menu.find((m) => (m.href ? isIn(path, m.href) : m.pages!.some((p) => isIn(path, p.href))))?.id ?? null;
  // The module of the open page is open, until the person opens or closes one. Moving to another module starts again.
  const [choice, setChoice] = useState<{ on: string | null; open: string | null } | null>(null);
  const open = choice && choice.on === current ? choice.open : current;

  const link = (p: PageDef, sub = false) => {
    const children = p.children ?? [];
    const active = children.length || p.exact ? path === p.href : isIn(path, p.href);
    return (
      <li key={p.id}>
        <Link
          href={p.href}
          aria-current={active ? 'page' : undefined}
          className={cn(row, 'min-h-[38px] gap-2.5 py-1.5 pr-3 text-sm', sub ? 'pl-14' : 'pl-9', active && here)}
        >
          <span aria-hidden className="opacity-70">›</span>
          {t(p.labelKey)}
        </Link>
        {children.length > 0 && isIn(path, p.href) && <ul>{children.map((c) => link(c, true))}</ul>}
      </li>
    );
  };

  return (
    <nav aria-label={t('shell.mainNav')} className="flex h-full flex-col overflow-y-auto bg-sidebar pb-4 text-[15px] text-sidebar-foreground">
      <div className="flex flex-col items-center gap-2 px-3 pb-4 pt-5 text-center">
        <Link href="/" aria-label={t('shell.homeLink')} className="grid size-16 place-items-center rounded-xl bg-white text-[26px] font-bold leading-none text-[#062746] no-underline">
          <span aria-hidden>i<span className="text-green">O</span></span>
        </Link>
        {branch && <span className="text-sm">{t('shell.branch', { name: branch })}</span>}
      </div>
      <ul>
        {menu.map((m) => {
          const Icon = MODULE_ICONS[m.id] ?? HouseIcon;
          if (m.href) {
            const active = isIn(path, m.href);
            return (
              <li key={m.id}>
                <Link href={m.href} aria-current={active ? 'page' : undefined} className={cn(row, 'min-h-11 px-4', active && here)}>
                  <Icon className="size-[18px] shrink-0" aria-hidden /> {t(m.labelKey)}
                </Link>
              </li>
            );
          }
          const expanded = open === m.id;
          return (
            <li key={m.id}>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setChoice({ on: current, open: expanded ? null : m.id })}
                className={cn(row, 'min-h-11 px-4', expanded && 'bg-sidebar-accent font-semibold text-white')}
              >
                <Icon className="size-[18px] shrink-0" aria-hidden />
                <span className="flex-1">{t(m.labelKey)}</span>
                {expanded ? <MinusIcon className="size-4" aria-hidden /> : <PlusIcon className="size-4" aria-hidden />}
              </button>
              {expanded && <ul>{m.pages!.map((p) => link(p))}</ul>}
            </li>
          );
        })}
      </ul>
      {footer && <div className="mt-auto px-4 pt-6 text-xs text-sidebar-muted">{footer}</div>}
    </nav>
  );
}
