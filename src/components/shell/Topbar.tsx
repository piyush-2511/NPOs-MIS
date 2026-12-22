'use client';

import { MenuIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { LanguageSwitch } from './LanguageSwitch';
import { ThemeToggle } from './ThemeToggle';

/**
 * Top bar. Slots: `start` (name of the NGO), `search` (search across all modules), `end` (updates and account menu),
 * `notice` (a full-width strip under the bar: support sessions, read-only billing state, console staff label).
 */
export function Topbar({ onMenu, onToggle, menuShown = true, start, search, end, notice }: { onMenu?: () => void; onToggle?: () => void; menuShown?: boolean; start?: React.ReactNode; search?: React.ReactNode; end?: React.ReactNode; notice?: React.ReactNode }) {
  const t = useTranslations('common.shell');
  return (
    <div className="sticky top-[env(safe-area-inset-top,0px)] z-20">
    <header className="flex min-h-16 items-center gap-1 bg-card px-2 py-2 shadow-sm sm:gap-2 sm:px-4">
      {onMenu && (
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onMenu} aria-label={t('openMenu')}>
          <MenuIcon className="size-5" aria-hidden />
        </Button>
      )}
      {onToggle && (
        <Button variant="ghost" size="icon" className="hidden md:inline-flex" onClick={onToggle} aria-expanded={menuShown} aria-label={t('toggleMenu')}>
          <MenuIcon className="size-5" aria-hidden />
        </Button>
      )}
      <div className="min-w-0 flex-1 sm:flex-none">{start}</div>
      <div className="shrink-0 sm:min-w-0 sm:flex-1">{search}</div>
      <LanguageSwitch className="hidden sm:flex" />
      <ThemeToggle />
      {end}
    </header>
    {notice && (
      <div role="status" className="border-b border-border bg-info-bg px-4 py-2 text-sm text-info-fg md:px-6">
        {notice}
      </div>
    )}
    </div>
  );
}
