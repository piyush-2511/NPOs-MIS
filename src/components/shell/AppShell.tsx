'use client';

import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { RightPanel } from './RightPanel';
import { RightPanelProvider } from './RightPanelContext';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

/**
 * Three-panel shell: Sidebar · content · RightPanel. Used by the workspace and the platform console.
 * The menu button hides or shows the sidebar; on phones the sidebar is a sheet. `banners` (billing state, support session,
 * announcements) sit under the top bar; `sidebar` replaces the module navigation (the console has its own).
 */
export function AppShell({
  children,
  branch,
  sidebarFooter,
  topStart,
  topSearch,
  topEnd,
  topNotice,
  banners,
  sidebar: sidebarOverride,
}: {
  children: React.ReactNode;
  /** The person's own branch, shown under the logo. */
  branch?: string | null;
  sidebarFooter?: React.ReactNode;
  topStart?: React.ReactNode;
  topSearch?: React.ReactNode;
  topEnd?: React.ReactNode;
  topNotice?: React.ReactNode;
  banners?: React.ReactNode;
  sidebar?: React.ReactNode;
}) {
  const t = useTranslations('common.shell');
  const [menuOpen, setMenuOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const path = usePathname();
  // Close the phone menu after navigating.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMenuOpen(false), [path]);

  const sidebar = sidebarOverride ?? <Sidebar branch={branch} footer={sidebarFooter} />;
  return (
    <RightPanelProvider>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-card focus:px-4 focus:py-2"
      >
        {t('skipToContent')}
      </a>
      <div className="flex min-h-dvh">
        {!hidden && <aside className="sticky top-0 hidden h-dvh w-[250px] shrink-0 md:block">{sidebar}</aside>}
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent side="left" closeLabel={t('closeMenu')} className="w-[280px] border-0 p-0">
            <SheetTitle className="sr-only">{t('mainNav')}</SheetTitle>
            {sidebar}
          </SheetContent>
        </Sheet>
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            onMenu={() => setMenuOpen(true)}
            onToggle={() => setHidden((h) => !h)}
            menuShown={!hidden}
            start={topStart}
            search={topSearch}
            end={topEnd}
            notice={topNotice}
          />
          {banners}
          <main
            id="main"
            tabIndex={-1}
            className="flex w-full flex-col gap-3.5 px-3 py-3.5 outline-none sm:px-[18px]"
          >
            {children}
          </main>
        </div>
      </div>
      <RightPanel />
    </RightPanelProvider>
  );
}
